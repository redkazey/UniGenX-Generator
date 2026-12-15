import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/webhook/mercadopago")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { MercadoPagoProvider } = await import("@/server/providers.server");
          const { markPaid, markFailed } = await import("@/server/db.server");
          const body = await request.json().catch(() => ({}));
          const r = await MercadoPagoProvider.verifyWebhook(request.headers, body, new URL(request.url));
          if (r?.status === "paid") await markPaid(r.orderId);
          else if (r?.status === "failed") await markFailed(r.orderId);
          return new Response("ok", { status: 200 });
        } catch (e) {
          console.error("webhook mp", e);
          return new Response("invalid", { status: 401 });
        }
      },
    },
  },
});
