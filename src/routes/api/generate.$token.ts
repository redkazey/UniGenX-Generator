import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

// Revela o MAC completo só depois de validar pago + expiração + token.
export const Route = createFileRoute("/api/generate/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { loadPaidOrder } = await import("@/server/download.server");
          const { order, mac } = await loadPaidOrder(params.token);
          const raw = String(mac ?? "").trim();
          const isMaster = raw.length === 0 || raw === "__MASTER__";
          return json({ mac: isMaster ? "" : raw, mode: isMaster ? "master" : "mac", type: order.type, expiresAt: null });
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : "Erro" }, 403);
        }
      },
    },
  },
});
