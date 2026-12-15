import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/stock")({ server: { handlers: { GET: async () => {
  try {
    const { getStockSummary } = await import("@/server/stock.server");
    const { enabled, available, ready, price, reopensAt } = await getStockSummary();
    return Response.json({ enabled, available, ready, price, reopensAt }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Não foi possível consultar o estoque" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
} } } });