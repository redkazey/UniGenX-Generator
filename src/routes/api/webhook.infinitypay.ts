import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/webhook/infinitypay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { InfinityPayProvider } = await import("@/server/providers.server");
          const { markPaid } = await import("@/server/db.server");
          const body = await request.json().catch(() => ({}));
          const r = await InfinityPayProvider.verifyWebhook(request.headers, body, new URL(request.url));
          if (r?.status === "paid") await markPaid(r.orderId);
          return new Response("ok", { status: 200 });
        } catch (e) {
          console.error("webhook infinitypay", e);
          return new Response("invalid", { status: 401 });
        }
      },
    },
  },
});
