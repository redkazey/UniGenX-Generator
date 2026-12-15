import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/dev/approve/$orderId")({
  server: { handlers: { GET: async ({ params }) => {
    if (process.env["NODE_ENV"] === "production") return json({ error: "Endpoint disponível somente em desenvolvimento" }, 404);
    try {
      const { rest, getSettings, markPaid } = await import("@/server/db.server");
      if (!(await getSettings()).dev_mode) return json({ error: "Modo sandbox desativado" }, 403);
      const rows = await rest<any[]>(`orders?id=eq.${params.orderId}&select=id,status`);
      if (!rows[0]) return json({ error: "Pedido não encontrado" }, 404);
      await markPaid(params.orderId);
      return json({ ok: true, status: "paid" });
    } catch (e) { return json({ error: e instanceof Error ? e.message : "Erro" }, 500); }
  } } },
});
