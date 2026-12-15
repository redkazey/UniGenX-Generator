import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/manual-proof/$id")({
  server: { handlers: { GET: async ({ params, request }) => {
    try {
      const a = await import("@/server/admin.server");
      if (!a.isAdmin(request)) return new Response("Não autorizado", { status: 401 });
      const { rest } = await import("@/server/db.server");
      const rows = await rest<any[]>(`manual_payment_requests?id=eq.${params.id}&select=proof_data,proof_file_name,proof_mime_type`);
      const row = rows[0];
      if (!row?.proof_data) return new Response("Comprovante não encontrado", { status: 404 });
      return new Response(row.proof_data, { headers: { "Content-Type": row.proof_mime_type || "application/octet-stream", "Content-Disposition": `inline; filename="${(row.proof_file_name || "comprovante").replace(/[^a-zA-Z0-9._-]/g, "_")}"`, "Cache-Control": "private, no-store" } });
    } catch { return new Response("Erro", { status: 500 }); }
  } } },
});
