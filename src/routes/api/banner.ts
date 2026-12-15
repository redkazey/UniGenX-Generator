import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/banner")({ server: { handlers: { GET: async () => {
  try { const { getStorefrontData } = await import("@/server/storefront.server"); return Response.json(await getStorefrontData(), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "Não foi possível carregar a loja" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
} } } });
