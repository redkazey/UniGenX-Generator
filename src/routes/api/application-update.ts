import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
export const Route = createFileRoute("/api/application-update")({ server: { handlers: {
  GET: async ({ request }) => {
    try {
      const { publicUpdate, updateVisitor } = await import("@/server/application-update.server");
      const visitor = updateVisitor(request);
      return Response.json({ update: await publicUpdate(visitor.hash) }, { headers: { "Cache-Control": "private, no-store", ...(visitor.cookie ? { "Set-Cookie": visitor.cookie } : {}) } });
    } catch { return Response.json({ error: "Não foi possível consultar a atualização" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
  },
  POST: async ({ request }) => {
    const parsed = z.object({ version: z.string().uuid() }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Atualização inválida" }, { status: 400 });
    try {
      const { prepareUpdateDownload, updateVisitor } = await import("@/server/application-update.server");
      const visitor = updateVisitor(request);
      const url = await prepareUpdateDownload(parsed.data.version, visitor.hash);
      return Response.json({ url }, { headers: { "Cache-Control": "private, no-store", ...(visitor.cookie ? { "Set-Cookie": visitor.cookie } : {}) } });
    } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Falha ao baixar atualização" }, { status: 409, headers: { "Cache-Control": "no-store" } }); }
  },
} } });
