import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/coupon")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { rest, getSettings } = await import("@/server/db.server");
          const b: any = await request.json().catch(() => ({}));
          const code = String(b.coupon ?? "").trim().toUpperCase();
          if (!code) return json({ error: "Informe o cupom" }, 400);
          const settings = await getSettings();
          const base = Number(b.type === "zip" ? settings.price_zip : settings.price_config);
          const rows = await rest<any[]>(`coupons?code=eq.${encodeURIComponent(code)}&select=*`);
          const c = rows[0];
          if (!c || !c.active) return json({ error: "Cupom inválido" }, 400);
          if (c.expires_at && new Date(c.expires_at).getTime() < Date.now()) return json({ error: "Cupom expirado" }, 400);
          if (c.max_uses != null && c.uses >= c.max_uses) return json({ error: "Cupom esgotado" }, 400);
          if (c.is_vip) return json({ ok: true, vip: true, price: 0, percent: 100 });
          let price = Math.round(base * (1 - Number(c.discount_percent) / 100) * 100) / 100;
          if (price <= 0) price = 0.01;
          return json({ ok: true, vip: false, price, percent: Number(c.discount_percent) });
        } catch (e) {
          console.error(e);
          return json({ error: "Não foi possível validar o cupom" }, 500);
        }
      },
    },
  },
});
