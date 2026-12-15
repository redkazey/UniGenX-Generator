import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/orders/$id")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        try {
          if (!/^[0-9a-f-]{36}$/i.test(params.id)) return json({ error: "Pedido inválido" }, 400);
          const b: any = await request.json().catch(() => ({}));
          const method = ["pix", "credit", "debit"].includes(b.method) ? b.method : "pix";
          const { rest } = await import("@/server/db.server");
          const rows = await rest<any[]>(`orders?id=eq.${params.id}&select=id,status,type,price,reuse_expires_at`);
          const o = rows[0];
          if (!o) return json({ error: "Pedido não encontrado" }, 404);
          if (o.status === "paid") return json({ error: "Este pedido já foi pago" }, 400);
          if (o.reuse_expires_at && new Date(o.reuse_expires_at).getTime() < Date.now()) return json({ error: "Este link foi encerrado e não pode mais ser usado" }, 400);
          let price = Math.round(Number(o.price) * 100) / 100;
          if (!(price > 0)) {
            const { getSettings } = await import("@/server/db.server");
            const s: any = await getSettings();
            const unit = o.type === "master" ? Number(s.price_master) : o.type === "zip" ? Number(s.price_zip) : o.type === "audio" ? (Number(s.price_audio) || Number(s.price_config)) : o.type === "xml" ? (Number(s.price_xml) || Number(s.price_config)) : Number(s.price_config);
            price = Math.round(unit * 100) / 100;
            if (!(price > 0)) return json({ error: "Preço do produto inválido no painel" }, 400);
          }
          if (o.type === "master") {
            const { getStockSummary, reserveMaster } = await import("@/server/stock.server");
            if (!(await getStockSummary()).enabled) return json({ error: "Produto Master desativado" }, 409);
            await reserveMaster(o.id);
          }
          const { getProvider } = await import("@/server/providers.server");
          const provider = await getProvider();
          const pay = await provider.impl.createPayment({
            id: o.id,
            price,
            type: o.type as any,
            method,
            origin: new URL(request.url).origin,
          });
          await rest(`orders?id=eq.${o.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              status: "pending",
              provider: provider.name,
              price,
              payment_id: pay.paymentId,
              pix_qr_code: pay.pixQrCode ?? null,
              pix_copy_paste: pay.pixCopyPaste ?? null,
              checkout_url: pay.checkoutUrl ?? null,
            }),
          });
          return json({ ok: true });
        } catch (e) {
          console.error(e);
          return json({ error: e instanceof Error ? e.message : "Erro ao gerar pagamento" }, 500);
        }
      },
      GET: async ({ params }) => {
        try {
          if (!/^[0-9a-f-]{36}$/i.test(params.id)) return json({ error: "Pedido inválido" }, 400);
          const { rest } = await import("@/server/db.server");
          const rows = await rest<any[]>(
            `orders?id=eq.${params.id}&select=id,status,type,price,mac_preview,provider,download_token,token_expires_at,pix_qr_code,pix_copy_paste,checkout_url,reuse_expires_at`,
          );
          const o = rows[0];
          if (!o) return json({ error: "Pedido não encontrado" }, 404);
          const ok =
            o.status === "paid" &&
            o.token_expires_at &&
            new Date(o.token_expires_at).getTime() > Date.now();
          const closed = !!o.reuse_expires_at && new Date(o.reuse_expires_at).getTime() < Date.now();
          if (closed && o.status === "pending") {
            await rest(`orders?id=eq.${params.id}&status=eq.pending`, { method: "PATCH", body: JSON.stringify({ status: "expired" }) });
            o.status = "expired";
          }
          const { download_token, token_expires_at, pix_qr_code, pix_copy_paste, checkout_url, reuse_expires_at, ...rest0 } = o;
          const pending = o.status === "pending";
          return json({
            ...rest0,
            reuseClosed: closed,
            downloadToken: ok ? download_token : null,
            pixQrCodeBase64: pending ? pix_qr_code ?? null : null,
            pixCopyPaste: pending ? pix_copy_paste ?? null : null,
            checkoutUrl: pending ? checkout_url ?? null : null,
            reuseExpiresAt: reuse_expires_at ?? null,
          });
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : "Erro" }, 500);
        }
      },
    },
  },
});
