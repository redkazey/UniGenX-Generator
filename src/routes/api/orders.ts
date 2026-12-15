import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Marcador interno: pedido sem MAC = modo Master (SN). Nunca é exibido ao usuário.
const MASTER_SENTINEL = "__MASTER__";

export const Route = createFileRoute("/api/orders")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { rest, getSettings } = await import("@/server/db.server");
          const settings = await getSettings();
          const limitRow = await rest<any[]>("settings?id=eq.1&select=max_stock_quantity").then((r) => r[0] ?? null).catch(() => null);
          return json({
            priceConfig: Number(settings.price_config),
            priceZip: Number(settings.price_zip),
            maxStockQuantity: Math.min(999, Math.max(1, Math.round(Number(limitRow?.max_stock_quantity) || 2))),
          });
        } catch (e) {
          console.error(e);
          return json({ error: "Erro ao carregar preços" }, 500);
        }
      },
      POST: async ({ request }) => {
        try {
          const { encrypt } = await import("@/server/crypto.server");
          const { rest, getSettings, markPaid } = await import("@/server/db.server");

          const b: any = await request.json();
          const type = String(b.type ?? "");
          const isMasterStock = type === "master";
          const isApp = type === "app";
          const mac = isApp || isMasterStock || type === "audiostock" ? "" : String(b.mac ?? "").trim().toUpperCase();
          // Modo MAC só quando o usuário digitou ou sorteou um MAC. Sem MAC = modo Master (SN).
          const hasMac = mac.length > 0;
          if (hasMac && !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) return json({ error: "MAC inválido" }, 400);
          if (type !== "config" && type !== "zip" && type !== "audio" && type !== "xml" && type !== "audiostock" && !isApp && !isMasterStock) return json({ error: "Tipo inválido" }, 400);
          if (!["pix", "credit", "debit"].includes(b.method)) return json({ error: "Método inválido" }, 400);
          const serial = String(b.serial ?? "");
          if (serial && !/^\d{8}$/.test(serial)) return json({ error: "Serial inválido" }, 400);

          const settings = await getSettings();
          const sAny: any = settings;
          // Unidades pedidas e limite de unidades por compra para os produtos que consomem estoque.
          const wantUnits = Math.min(999, Math.max(1, Math.floor(Number(b.quantity) || 1)));
          const limitRow = await rest<any[]>("settings?id=eq.1&select=max_stock_quantity").then((r) => r[0] ?? null).catch(() => null);
          const maxStockQty = Math.min(999, Math.max(1, Math.round(Number(limitRow?.max_stock_quantity) || 2)));
          // Loja fechada: nenhuma compra é criada. O painel do admin continua acessível.
          const openRow = await rest<any[]>("settings?id=eq.1&select=store_open").then((r) => r[0] ?? null).catch(() => null);
          if (openRow && openRow.store_open === false) return json({ error: "A loja está fechada no momento" }, 403);
          if (isMasterStock) {
            const { getStockSummary } = await import("@/server/stock.server");
            const stock = await getStockSummary();
            if (!stock.enabled || stock.ready <= 0) return json({ error: "Estoque Master indisponível" }, 409);
            if (stock.ready < wantUnits) return json({ error: `Estoque Master insuficiente para ${wantUnits} unidades` }, 409);
          }
          const reserveStock = async (id: string) => {
            if (isMasterStock) { const { reserveMaster } = await import("@/server/stock.server"); await reserveMaster(id, wantUnits); }
            if (type === "audiostock") { const { reserveAudioStock } = await import("@/server/audio-stock.server"); await reserveAudioStock(id, wantUnits); }
          };
          if (type === "config" && sAny.enable_config === false) return json({ error: "Indisponível no momento" }, 400);
          if (type === "zip" && sAny.enable_zip === false) return json({ error: "Indisponível no momento" }, 400);
          if (type === "xml" && sAny.enable_xml === false) return json({ error: "Indisponível no momento" }, 400);
          if (type === "audio") {
            const ab = await rest<any[]>("audio_base?id=eq.1&select=id").catch(() => [] as any[]);
            if (sAny.enable_audio !== true || !ab.length) return json({ error: "Indisponível no momento" }, 400);
          }
          if (isApp) {
            const { getAppInfo } = await import("@/server/app.server");
            const info = await getAppInfo();
            if (sAny.enable_app !== true || !info.file) return json({ error: "Indisponível no momento" }, 400);
          }
          let audioStockPrice = 0;
          if (type === "audiostock") {
            const { audioStockAvailable } = await import("@/server/audio-stock.server");
            const st = await audioStockAvailable();
            if (!st.enabled || st.ready <= 0) return json({ error: "Indisponível no momento" }, 409);
            if (st.ready < wantUnits) return json({ error: `Estoque insuficiente para ${wantUnits} unidades` }, 409);
            audioStockPrice = st.price;
          }
          const unit = type === "audiostock" ? audioStockPrice : isMasterStock ? Number(sAny.price_master) : isApp
            ? Math.max(0, Number(sAny.price_app) || 0)
            : type === "zip"
              ? Number(settings.price_zip)
              : type === "audio"
                ? Number(sAny.price_audio) || Number(settings.price_config)
                : type === "xml"
                  ? Number(sAny.price_xml) || Number(settings.price_config)
                  : Number(settings.price_config);
          if (isMasterStock && !(unit > 0)) return json({ error: "Preço Master não configurado" }, 400);
          const basePrice = Math.round((unit + (!isApp && type !== "audio" && hasMac && b.macManual === true ? (type === "zip" ? 25 : 15) : 0)) * 100) / 100;
          const WHOLESALE_MIN = 10;
          const WHOLESALE_OFF = 0.3;
          const quantity = Math.min(999, Math.max(1, Math.floor(Number(b.quantity) || 1)));
          const cartUnits = Math.min(9999, Math.max(quantity, Math.floor(Number(b.cartUnits) || 0)));
          const maxQty = isMasterStock || isApp || type === "audiostock" ? maxStockQty : 999;
          if (quantity > maxQty) return json({ error: `Este produto permite no máximo ${maxQty} ${maxQty === 1 ? "unidade" : "unidades"} por compra` }, 400);
          const subtotal = Math.round(basePrice * quantity * 100) / 100;
          const wholesale = cartUnits >= WHOLESALE_MIN;
          let price = wholesale ? Math.round(subtotal * (1 - WHOLESALE_OFF) * 100) / 100 : subtotal;

          let coupon: any = null;
          const couponCode = String(b.coupon ?? "").trim().toUpperCase();
          if (wholesale && couponCode) return json({ error: "No atacado o cupom não pode ser usado" }, 400);
          if (couponCode && quantity > 1) return json({ error: "O cupom só pode ser usado na compra de 1 unidade" }, 400);
          if (couponCode) {
            const rows = await rest<any[]>(`coupons?code=eq.${encodeURIComponent(couponCode)}&select=*`);
            coupon = rows[0];
            if (!coupon || !coupon.active) return json({ error: "Cupom inválido" }, 400);
            if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) return json({ error: "Cupom expirado" }, 400);
            if (coupon.max_uses != null && coupon.uses >= coupon.max_uses) return json({ error: "Cupom esgotado" }, 400);
            if (!coupon.is_vip) {
              price = Math.round(basePrice * (1 - Number(coupon.discount_percent) / 100) * 100) / 100;
              if (price <= 0) price = 0.01;
            }
          }

          const orderBody = {
            mac_encrypted: encrypt(hasMac ? mac : MASTER_SENTINEL),
            mac_preview: hasMac ? mac.split(":").slice(0, 3).join(":") : null,
            type,
            folder_name: String(b.folder ?? "CONFIG_UNIGENX").slice(0, 80),
            channel: String(b.channel ?? "SBTHD").slice(0, 40),
            user_id_custom: String(b.userId ?? "").slice(0, 80),
            serial: serial || null,
            coupon_code: coupon ? coupon.code : null,
            units: quantity,
            downloads_left: quantity,
          };
          const useCoupon = async () => {
            if (coupon) await rest(`coupons?id=eq.${coupon.id}`, { method: "PATCH", body: JSON.stringify({ uses: Number(coupon.uses) + 1 }) });
          };
          const paidNow = async (orderId: string) => {
            await reserveStock(orderId);
            await markPaid(orderId);
            const [paidOrder] = await rest<any[]>(`orders?id=eq.${orderId}&select=download_token`);
            await useCoupon();
            return json({ id: orderId, status: "paid", mode: hasMac ? "mac" : "master", downloadToken: paidOrder?.download_token });
          };

          // Cupom VIP: libera sem pagamento.
          if (coupon?.is_vip) {
            const [vipOrder] = await rest<any[]>("orders", {
              method: "POST",
              body: JSON.stringify({ ...orderBody, price: 0, provider: settings.payment_provider }),
            });
            return await paidNow(vipOrder.id);
          }

          // Aplicativo com preço zerado no painel: libera direto, sem passar pelo gateway.
          if (isApp && !(price > 0)) {
            const [freeOrder] = await rest<any[]>("orders", {
              method: "POST",
              body: JSON.stringify({ ...orderBody, price: 0, provider: settings.payment_provider }),
            });
            return await paidNow(freeOrder.id);
          }

          const { getProvider } = await import("@/server/providers.server");
          const provider = await getProvider();

          const [order] = await rest<any[]>("orders", {
            method: "POST",
            body: JSON.stringify({ ...orderBody, price, provider: provider.name }),
          });

          await reserveStock(order.id);
          const origin = new URL(request.url).origin;
          const pay = await provider.impl.createPayment({
            id: order.id,
            price,
            // O gateway tipa apenas "config" | "zip"; os demais produtos (app, áudio, xml) seguem o mesmo fluxo.
            type: type as "config" | "zip",
            method: b.method,
            origin,
          });

          await rest(`orders?id=eq.${order.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              payment_id: pay.paymentId,
              pix_qr_code: pay.pixQrCode ?? null,
              pix_copy_paste: pay.pixCopyPaste ?? null,
              checkout_url: pay.checkoutUrl ?? null,
            }),
          });
          await useCoupon();

          // Nunca devolve o MAC completo: só o preview.
          return json({
            id: order.id,
            status: "pending",
            macPreview: order.mac_preview,
            mode: hasMac ? "mac" : "master",
            pixQrCodeBase64: pay.pixQrCode,
            pixCopyPaste: pay.pixCopyPaste,
            checkoutUrl: pay.checkoutUrl,
          });
        } catch (e) {
          console.error(e);
          return json({ error: e instanceof Error ? e.message : "Erro ao criar pedido" }, 500);
        }
      },
    },
  },
});
