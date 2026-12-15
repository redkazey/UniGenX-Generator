import { createFileRoute } from "@tanstack/react-router";
import crypto from "node:crypto";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/admin")({
  server: { handlers: {
    GET: async ({ request }) => {
      try {
        const a = await import("@/server/admin.server");
        if (!a.isAdmin(request)) return json({ error: "Não autorizado" }, 401);
        const { rest, getSettings } = await import("@/server/db.server");
        const { getProviderConfig, maskSecret } = await import("@/server/provider-config.server");
        let orders: any[] = [];
        let settings: any;
        let providerConfig: any = {};
        let manualRequests: any[] = [];
        let manualLinks: any[] = [];
        let coupons: any[] = [];
        const dbm = await import("@/server/db.server");
        const diagnostics: Record<string, boolean> = {
          "Tabelas (pedidos, configurações, cupons)": false,
          "URL do banco (SUPABASE_URL)": !!dbm.resolveDbUrl(),
          "Chave de serviço (SUPABASE_SERVICE_ROLE_KEY)": !!dbm.resolveDbKey(),
          "JWT_SECRET": !!process.env["JWT_SECRET"]?.trim(),
          "ENCRYPTION_KEY": !!process.env["ENCRYPTION_KEY"]?.trim(),
        };
        try {
          [orders, settings] = await Promise.all([
            rest<any[]>("orders?select=id,type,price,status,provider,created_at,mac_preview,mac_encrypted,paid_at,coupon_code,folder_name,channel,serial,downloaded_at,reused_at&order=created_at.desc&limit=200"),
            getSettings(),
          ]);
          providerConfig = await getProviderConfig();
          diagnostics["Mercado Pago • Access token salvo"] = !!providerConfig.mercadopago_access_token;
          diagnostics["Mercado Pago • Segredo do webhook salvo"] = !!providerConfig.mercadopago_webhook_secret;
          diagnostics["Infinity Pay • API key e handle salvos"] = !!providerConfig.infinitypay_api_key && !!providerConfig.infinitypay_handle;
          [manualRequests, manualLinks] = await Promise.all([
            rest<any[]>("manual_payment_requests?select=id,release_code,status,created_at,proof_file_name,order_id&order=created_at.desc&limit=100"),
            rest<any[]>("manual_payment_links?select=*&order=created_at.desc&limit=100"),
          ]);
          coupons = await rest<any[]>("coupons?select=*&order=created_at.desc&limit=100").catch(() => []);
          diagnostics["Tabelas (pedidos, configurações, cupons)"] = await rest<any[]>("coupons?select=id&limit=1").then(() => true).catch(() => false);
        } catch (databaseError) {
          console.warn("Painel admin sem banco conectado; exibindo valores iniciais:", databaseError);
          settings = { price_config: 9.9, price_zip: 19.9, payment_provider: "mercadopago", dev_mode: false };
        }
        const masked = Object.fromEntries(Object.entries(providerConfig).map(([key, value]) => [key, maskSecret(value as string)]));
        const { decrypt } = await import("@/server/crypto.server");
        orders = orders.map((o) => {
          let mac_released: string | null = null;
          if (o.status === "paid" && o.mac_encrypted) { try { mac_released = decrypt(o.mac_encrypted); } catch { mac_released = null; } }
          const { mac_encrypted, ...rest2 } = o;
          return { ...rest2, mac_released };
        });
        try {
          const nowIso = new Date().toISOString();
          await rest(`orders?status=eq.pending&reuse_expires_at=lt.${encodeURIComponent(nowIso)}`, { method: "PATCH", body: JSON.stringify({ status: "expired" }) });
          const cutoff = Date.now();
          orders = orders.map((o) => (o.status === "pending" && o.reuse_expires_at && new Date(o.reuse_expires_at).getTime() < cutoff ? { ...o, status: "expired" } : o));
        } catch { /* coluna ainda nao aplicada */ }
        const paid = orders.filter((o) => o.status === "paid");
        const revenueCfg = await rest<any[]>("settings?id=eq.1&select=revenue_mode,revenue_manual").then((r) => r[0] ?? null).catch(() => null);
        const site = await rest<any[]>("settings?id=eq.1&select=hero_text,hero_text_active,popup_active,popup_title,popup_text,popup_button,popup_link").then((r) => r[0] ?? null).catch(() => null);
        let popups: any[] = [];
        let support: { text: string; active: boolean } = { text: "", active: true };
        try {
          const extra = await rest<any[]>("settings?id=eq.1&select=popups,download_support_text,download_support_active");
          const row = extra[0];
          if (row) {
            popups = (Array.isArray(row.popups) ? row.popups : []).slice(0, 6);
            support = { text: String(row.download_support_text ?? ""), active: row.download_support_active !== false };
          }
        } catch { /* colunas novas ainda nao aplicadas */ }
        const banner = await rest<any[]>("settings?id=eq.1&select=banner_text,banner_link,banner_active,banner_scrolling,banner_coupon_code,banner_font_size,banner_speed").then((r) => r[0] ?? null).catch(() => null);
        let products: any = { config: true, zip: true, xml: true, audio: false, audioFile: false, audioName: "", audioSize: 0 };
        try {
          const fl = await rest<any[]>("settings?id=eq.1&select=enable_config,enable_zip,enable_xml,enable_audio");
          const au = await rest<any[]>("audio_base?id=eq.1&select=file_name,size");
          const has = !!au[0];
          products = { config: fl[0]?.enable_config !== false, zip: fl[0]?.enable_zip !== false, xml: fl[0]?.enable_xml !== false, audio: has && fl[0]?.enable_audio === true, audioFile: has, audioName: au[0]?.file_name ?? "", audioSize: Number(au[0]?.size) || 0 };
        } catch { /* migration ainda nao aplicada */ }
        let app: any = { file: false, name: "", displayName: "Aplicativo", size: 0, active: false, price: 0 };
        try {
          const ab = await rest<any[]>("app_base?id=eq.1&select=file_name,display_name,size,chunks");
          const st = await rest<any[]>("settings?id=eq.1&select=enable_app,price_app,app_name");
          const ar = ab[0];
          const sr = st[0];
          app = { file: !!ar, name: ar?.file_name ?? "", displayName: String(sr?.app_name ?? ar?.display_name ?? "Aplicativo"), size: Number(ar?.size) || 0, active: !!ar && sr?.enable_app === true, price: Math.max(0, Number(sr?.price_app) || 0) };
        } catch { /* migration do aplicativo ainda nao aplicada */ }
        const { getStockSummary } = await import("@/server/stock.server");
        const stock = await getStockSummary();
        const storeRow = await rest<any[]>("settings?id=eq.1&select=store_open,stock_display,max_stock_quantity").then((r) => r[0] ?? null).catch(() => null);
        const store = { open: storeRow?.store_open !== false, stockDisplay: Math.max(0, Math.round(Number(storeRow?.stock_display) || 0)), maxStockQuantity: Math.min(999, Math.max(1, Math.round(Number(storeRow?.max_stock_quantity) || 2))) };
        const wholesaleRow = await rest<any[]>("settings?id=eq.1&select=wholesale_display,wholesale_enabled,wholesale_min,wholesale_percent").then((r) => r[0] ?? null).catch(() => null);
        const wholesale = { display: wholesaleRow?.["wholesale_display"] !== false, enabled: wholesaleRow?.wholesale_enabled !== false, min: Math.min(999, Math.max(1, Math.round(Number(wholesaleRow?.wholesale_min) || 10))), percent: Math.min(95, Math.max(0, Math.round(Number(wholesaleRow?.wholesale_percent ?? 30)))) };
        const manualRow = await rest<any[]>("settings?id=eq.1&select=manual_generation").then((r) => r[0] ?? null).catch(() => null);
        const socialRow = await rest<any[]>("settings?id=eq.1&select=social_proof_enabled,social_proof_mode,social_proof_min,social_proof_max,social_proof_value,visitors_mode,visitors_min,visitors_max").then((r) => r[0] ?? null).catch(() => null);
        const socialMode = socialRow?.social_proof_mode === "manual" || socialRow?.social_proof_mode === "off" ? socialRow.social_proof_mode : "auto";
        const socialMin = Math.min(500, Math.max(2, Math.round(Number(socialRow?.social_proof_min) || 9)));
        const socialMax = Math.max(socialMin, Math.min(500, Math.round(Number(socialRow?.social_proof_max) || 27)));
        const socialProof = {
          enabled: socialRow?.social_proof_enabled === true,
          mode: socialMode,
          min: socialMin,
          max: socialMax,
          value: Math.min(socialMax, Math.max(socialMin, Math.round(Number(socialRow?.social_proof_value) || 14))),
          visitorsMode: socialRow?.visitors_mode === "real" || socialRow?.visitors_mode === "fake" ? socialRow.visitors_mode : "off",
          visitorsMin: Math.min(5000, Math.max(2, Math.round(Number(socialRow?.visitors_min) || 18))),
          visitorsMax: Math.min(5000, Math.max(2, Math.round(Number(socialRow?.visitors_max) || 46))),
        };
        const manualGeneration = manualRow?.manual_generation === true;
        if (orders.length) {
          const deliveries = await rest<any[]>(`config_stock_downloads?order_id=in.(${orders.map((o) => o.id).join(",")})&select=order_id,stock_id,file_name,downloaded_at&order=downloaded_at.desc&limit=1000`);
          orders = orders.map((o) => ({ ...o, stockFiles: deliveries.filter((f) => f.order_id === o.id) }));
        }
        return json({ store, wholesale, socialProof, manualGeneration, stock, app, products, banner, site: { ...(site ?? {}), popups, support }, coupons, diagnostics, settings, providerConfig: masked, providerPlain: providerConfig, manualRequests, manualLinks, stats: { sales: paid.length, revenue: revenueCfg?.revenue_mode === "manual" ? Number(revenueCfg.revenue_manual) || 0 : paid.reduce((s, o) => s + Number(o.price), 0), revenueAuto: paid.reduce((s, o) => s + Number(o.price), 0), revenueMode: revenueCfg?.revenue_mode === "manual" ? "manual" : "auto", pending: orders.filter((o) => o.status === "pending").length }, orders });
      } catch (e) { console.error(e); return json({ error: "Erro ao carregar painel" }, 500); }
    },
    POST: async ({ request }) => {
      try {
        const a = await import("@/server/admin.server");
        if (!a.isAdmin(request)) return json({ error: "Não autorizado" }, 401);
        const { rest, reuseExpiresAt } = await import("@/server/db.server");
        const { saveProviderConfig } = await import("@/server/provider-config.server");
        const b: any = await request.json().catch(() => ({}));
        const admin = await a.getAdmin();
        const now = new Date().toISOString();
        if (b.action === "provider-config") {
          await saveProviderConfig({
            mercadopago_access_token: b.mercadopago_access_token || undefined,
            mercadopago_public_key: b.mercadopago_public_key || undefined,
            mercadopago_webhook_secret: b.mercadopago_webhook_secret || undefined,
            infinitypay_api_key: b.infinitypay_api_key || undefined,
            infinitypay_handle: b.infinitypay_handle || undefined,
            infinitypay_webhook_secret: b.infinitypay_webhook_secret || undefined,
          } as any);
          return json({ ok: true });
        }
        if (b.action === "coupon-create") {
          const code = String(b.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
          if (!code) return json({ error: "Código do cupom inválido" }, 400);
          const pct = Math.round(Number(b.discountPercent) || 0);
          const vip = !!b.isVip;
          if (!vip && (pct < 1 || pct > 100)) return json({ error: "Desconto deve ser entre 1 e 100%" }, 400);
          const maxUses = b.maxUses ? Math.max(1, Math.round(Number(b.maxUses))) : null;
          const [row] = await rest<any[]>("coupons", { method: "POST", body: JSON.stringify({ code, discount_percent: vip ? 0 : pct, is_vip: vip, max_uses: maxUses, expires_at: b.expiresAt || null }) });
          return json({ ok: true, coupon: row });
        }
        if (b.action === "coupon-toggle") {
          await rest(`coupons?id=eq.${encodeURIComponent(String(b.id))}`, { method: "PATCH", body: JSON.stringify({ active: !!b.active }) });
          return json({ ok: true });
        }
        if (b.action === "coupon-reuse") {
          const id = encodeURIComponent(String(b.id));
          const cur = await rest<any[]>(`coupons?id=eq.${id}&select=expires_at`);
          const expired = cur[0]?.expires_at && new Date(cur[0].expires_at).getTime() < Date.now();
          await rest(`coupons?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ uses: 0, active: true, ...(expired ? { expires_at: null } : {}) }) });
          return json({ ok: true });
        }
        if (b.action === "coupon-delete") {
          await rest(`coupons?id=eq.${encodeURIComponent(String(b.id))}`, { method: "DELETE" });
          return json({ ok: true });
        }
        if (b.action === "banner-save") {
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ banner_text: String(b.text ?? "").slice(0, 300), banner_link: String(b.link ?? "").slice(0, 300), banner_active: !!b.active, banner_scrolling: !!b.scrolling, banner_font_size: Math.min(40, Math.max(12, Math.round(Number(b.fontSize)) || 13)), banner_speed: Math.min(10, Math.max(1, Math.round(Number(b.speed)) || 3)), banner_coupon_code: String(b.couponCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20), updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "site-save") {
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ hero_text: String(b.heroText ?? "").slice(0, 400), hero_text_active: b.heroTextActive !== false, popup_active: !!b.popupActive, popup_title: String(b.popupTitle ?? "").slice(0, 100), popup_text: String(b.popupText ?? "").slice(0, 800), popup_button: String(b.popupButton ?? "").slice(0, 40), popup_link: String(b.popupLink ?? "").slice(0, 300), updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "popups-save") {
          const list = Array.isArray(b.popups) ? b.popups.slice(0, 6) : [];
          const clean = list.map((p: any, i: number) => ({
            id: String(p?.id ?? `p${i + 1}`).slice(0, 40),
            active: !!p?.active,
            title: String(p?.title ?? "").slice(0, 100),
            text: String(p?.text ?? "").slice(0, 800),
            button: String(p?.button ?? "").slice(0, 40),
            link: String(p?.link ?? "").slice(0, 300),
            frequency: p?.frequency === "always" ? "always" : "once",
          }));
          const first = clean.find((p: any) => p.active) ?? clean[0];
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ popups: clean, popup_active: clean.some((p: any) => p.active), popup_title: first?.title ?? "", popup_text: first?.text ?? "", popup_button: first?.button ?? "", popup_link: first?.link ?? "", updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "support-save") {
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ download_support_text: String(b.text ?? "").slice(0, 600), download_support_active: b.active !== false, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "audio-upload") {
          const data = String(b.data ?? "");
          const buf = Buffer.from(data, "base64");
          if (buf.length < 44 || buf.subarray(0, 4).toString("latin1") !== "RIFF") return json({ error: "Envie um arquivo .wav válido" }, 400);
          if (buf.length > 60 * 1024 * 1024) return json({ error: "Arquivo maior que 60 MB" }, 400);
          await rest("audio_base?id=eq.1", { method: "DELETE" });
          await rest("audio_base", { method: "POST", body: JSON.stringify({ id: 1, file_name: String(b.name ?? "google_base.wav").slice(0, 100), size: buf.length, data_b64: buf.toString("base64"), updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "audio-delete") {
          await rest("audio_base?id=eq.1", { method: "DELETE" });
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ enable_audio: false, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "products-save") {
          const has = (await rest<any[]>("audio_base?id=eq.1&select=id")).length > 0;
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ enable_config: b.config !== false, enable_zip: b.zip !== false, enable_xml: b.xml !== false, enable_audio: has && b.audio === true, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "order-reuse-bulk") {
          const ids = (Array.isArray(b.ids) ? b.ids : []).map((x: any) => String(x)).slice(0, 200);
          if (!ids.length) return json({ error: "Nenhum pedido selecionado" }, 400);
          for (const id of ids) {
            await rest(`orders?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status: "pending", downloaded_at: null, paid_at: null, reused_at: now, reuse_expires_at: reuseExpiresAt() }) });
          }
          return json({ ok: true, urls: ids.map((id: string) => ({ id, url: `/checkout/${id}` })) });
        }
        if (b.action === "order-reuse") {
          const id = encodeURIComponent(String(b.id));
          const rows = await rest<any[]>(`orders?id=eq.${id}&select=id`);
          if (!rows[0]) return json({ error: "Pedido não encontrado" }, 404);
          await rest(`orders?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ status: "pending", downloaded_at: null, paid_at: null, reused_at: now, reuse_expires_at: reuseExpiresAt() }) });
          return json({ ok: true, url: `/checkout/${rows[0].id}` });
        }
        if (b.action === "revenue-save") {
          const mode = b.mode === "manual" ? "manual" : "auto";
          const value = mode === "manual" ? Math.max(0, Number(b.value) || 0) : 0;
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ revenue_mode: mode, revenue_manual: value, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "order-paid") {
          const { markPaid } = await import("@/server/db.server");
          await markPaid(String(b.id));
          return json({ ok: true });
        }
        if (b.action === "order-delete") {
          await rest(`orders?id=eq.${encodeURIComponent(String(b.id))}`, { method: "DELETE" });
          return json({ ok: true });
        }
        if (b.action === "manual-link") {
          const code = String(b.code ?? crypto.randomBytes(5).toString("hex")).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
          if (!code) return json({ error: "Código inválido" }, 400);
          const price = Number(b.price);
          if (!(price > 0) || !["config", "zip"].includes(b.type)) return json({ error: "Preço ou tipo inválido" }, 400);
          const [row] = await rest<any[]>("manual_payment_links", { method: "POST", body: JSON.stringify({ code, label: String(b.label || "Pagamento manual").slice(0, 100), price, type: b.type, expires_at: b.expiresAt || null }) });
          return json({ ok: true, link: row });
        }
        if (b.action === "manual-approve") {
          const code = String(b.code ?? "").trim().toUpperCase();
          const requests = await rest<any[]>(`manual_payment_requests?release_code=eq.${encodeURIComponent(code)}&select=*`);
          const item = requests[0];
          if (!item) return json({ error: "Código não encontrado" }, 404);
          if (item.status !== "pending") return json({ error: "Este código já foi utilizado" }, 409);
          const { markPaid } = await import("@/server/db.server");
          await markPaid(item.order_id);
          await rest(`manual_payment_requests?id=eq.${item.id}`, { method: "PATCH", body: JSON.stringify({ status: "approved", reviewed_at: now }) });
          return json({ ok: true });
        }
        if (String(b.action ?? "").startsWith("audio-stock-")) {
          const m = await import("@/server/audio-stock.server");
          return json(await m.handleAdmin(b));
        }
        if (b.action === "app-upload-start") {
          await rest("app_base_chunks?idx=gte.0", { method: "DELETE" });
          await rest("app_base?id=eq.1", { method: "DELETE" });
          return json({ ok: true });
        }
        if (b.action === "app-upload-chunk") {
          const idx = Math.max(0, Math.round(Number(b.idx) || 0));
          const data = String(b.data ?? "");
          if (!data) return json({ error: "Parte vazia" }, 400);
          await rest(`app_base_chunks?idx=eq.${idx}`, { method: "DELETE" });
          await rest("app_base_chunks", { method: "POST", body: JSON.stringify({ idx, data_b64: data }) });
          return json({ ok: true });
        }
        if (b.action === "app-upload-finish") {
          const size = Math.max(0, Math.round(Number(b.size) || 0));
          const chunks = Math.max(0, Math.round(Number(b.chunks) || 0));
          if (!chunks || !size) return json({ error: "Arquivo inválido" }, 400);
          if (size > 200 * 1024 * 1024) return json({ error: "Arquivo maior que 200 MB" }, 400);
          await rest("app_base?id=eq.1", { method: "DELETE" });
          await rest("app_base", { method: "POST", body: JSON.stringify({ id: 1, file_name: String(b.name ?? "app.apk").slice(0, 120), display_name: String(b.displayName ?? "Aplicativo").slice(0, 80), size, chunks, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "app-delete") {
          await rest("app_base_chunks?idx=gte.0", { method: "DELETE" });
          await rest("app_base?id=eq.1", { method: "DELETE" });
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ enable_app: false, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "app-save") {
          const appPrice = Math.max(0, Number(b.price) || 0);
          const appName = String(b.displayName ?? "").trim().slice(0, 80) || "Aplicativo";
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ enable_app: b.active === true, price_app: appPrice, app_name: appName, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "store-save") {
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ store_open: b.open !== false, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "stock-limit-save") {
          const limit = Math.min(999, Math.max(1, Math.round(Number(b.value) || 2)));
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ max_stock_quantity: limit, updated_at: now }) });
          return json({ ok: true, maxStockQuantity: limit });
        }
        if (b.action === "stock-display-save") {
          const shown = Math.max(0, Math.round(Number(b.value) || 0));
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ stock_display: shown, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "wholesale-display-save") {
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ wholesale_display: b.enabled !== false, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "wholesale-save") {
          const enabled = b.enabled !== false;
          const min = Math.min(999, Math.max(1, Math.round(Number(b.min) || 10)));
          const percent = Math.min(95, Math.max(0, Math.round(Number(b.percent ?? 30))));
          const patch: Record<string, unknown> = { wholesale_enabled: enabled, wholesale_min: min, wholesale_percent: percent, updated_at: now };
          if (b.display !== undefined) patch["wholesale_display"] = b.display !== false;
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify(patch) });
          return json({ ok: true, wholesale: { enabled, min, percent } });
        }
        if (b.action === "social-proof-save") {
          const mode = ["auto", "manual", "off"].includes(b.mode) ? b.mode : "auto";
          const min = Math.min(500, Math.max(2, Math.round(Number(b.min) || 9)));
          const max = Math.min(500, Math.max(min, Math.round(Number(b.max) || 27)));
          const value = Math.min(max, Math.max(min, Math.round(Number(b.value) || 14)));
          const visitorsMode = ["real", "fake", "off"].includes(b.visitorsMode) ? b.visitorsMode : "off";
          const visitorsMin = Math.min(5000, Math.max(2, Math.round(Number(b.visitorsMin) || 18)));
          const visitorsMax = Math.min(5000, Math.max(visitorsMin, Math.round(Number(b.visitorsMax) || 46)));
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ social_proof_enabled: b.enabled === true, social_proof_mode: mode, social_proof_min: min, social_proof_max: max, social_proof_value: value, visitors_mode: visitorsMode, visitors_min: visitorsMin, visitors_max: visitorsMax, updated_at: now }) });
          return json({ ok: true, socialProof: { enabled: b.enabled === true, mode, min, max, value, visitorsMode, visitorsMin, visitorsMax } });
        }
        if (b.action === "manual-generation-save") {
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ manual_generation: b.enabled === true, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "files-delete-all") {
          await rest("audio_base?id=eq.1", { method: "DELETE" });
          await rest("app_base_chunks?idx=gte.0", { method: "DELETE" });
          await rest("app_base?id=eq.1", { method: "DELETE" });
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ enable_audio: false, enable_app: false, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "master-price-save") { const pm = Number(b.priceMaster); if (!Number.isFinite(pm) || pm < 0) return json({ error: "Preço Master inválido" }, 400); await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ price_master: pm, updated_at: now }) }); return json({ ok: true }); } const pinOk = () => a.verifySecret(String(b.pin ?? ""), admin.pin_hash);
        if (b.action === "prices") {
          const pc = Number(b.priceConfig); const pz = Number(b.priceZip);
          if (!(pc > 0) || !(pz > 0)) return json({ error: "Preço inválido" }, 400);
          const pa = Number(b.priceAudio);
          const audioPart = pa > 0 ? { price_audio: pa } : {};
          const px = Number(b.priceXml);
          const xmlPart = px > 0 ? { price_xml: px } : {};
          const pm = Number(b.priceMaster);
          if (b.priceMaster !== undefined && (!Number.isFinite(pm) || pm < 0)) return json({ error: "Preço Master inválido" }, 400);
          const masterPart = b.priceMaster !== undefined ? { price_master: pm } : {};
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ price_config: pc, price_zip: pz, ...audioPart, ...xmlPart, ...masterPart, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "provider") {
          if (!["mercadopago", "infinitypay"].includes(b.provider)) return json({ error: "Provedor inválido" }, 400);
          await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ payment_provider: b.provider, updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "password") {
          if (!(await pinOk())) return json({ error: "PIN incorreto" }, 403);
          const np = String(b.newPassword ?? "");
          if (np.length < 8) return json({ error: "A senha precisa de 8+ caracteres" }, 400);
          await rest(`admins?id=eq.${admin.id}`, { method: "PATCH", body: JSON.stringify({ password_hash: await a.hashSecret(np), updated_at: now }) });
          return json({ ok: true });
        }
        if (b.action === "pin") {
          if (!(await a.verifySecret(String(b.password ?? ""), admin.password_hash))) return json({ error: "Senha atual incorreta" }, 403);
          const np = String(b.newPin ?? "");
          if (!/^\d{4}$/.test(np)) return json({ error: "O PIN tem 4 dígitos" }, 400);
          await rest(`admins?id=eq.${admin.id}`, { method: "PATCH", body: JSON.stringify({ pin_hash: await a.hashSecret(np), updated_at: now }) });
          return json({ ok: true });
        }
        return json({ error: "Ação inválida" }, 400);
      } catch (e) { console.error(e); return json({ error: e instanceof Error ? e.message : "Erro ao salvar" }, 500); }
    },
  } },
});
