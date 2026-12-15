import { createFileRoute } from "@tanstack/react-router";

const UUID = /^[0-9a-f-]{36}$/i;

const fail = (error: string, status: number) =>
  new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const cleanName = (name: unknown, fallback: string) => String(name ?? "").replace(/[\r\n"\\/]/g, "_").slice(0, 200) || fallback;

const attachment = (name: string, mime: string, bytes: Uint8Array) =>
  new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `attachment; filename="${name}"`,
      "X-File-Name": encodeURIComponent(name),
      "Cache-Control": "no-store",
    },
  });

// Download interno do ADM: só lê o arquivo. Não consome estoque, não grava entrega
// e não entra nas métricas de vendas, pedidos ou entregas dos clientes.
export const Route = createFileRoute("/api/admin-download")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { isAdmin } = await import("@/server/admin.server");
          if (!isAdmin(request)) return fail("Não autorizado", 401);
          const { rest } = await import("@/server/db.server");
          const q = new URL(request.url).searchParams;
          const kind = String(q.get("kind") ?? "");
          const id = String(q.get("id") ?? "");

          // google_base.wav enviado na seção Loja e arquivos.
          if (kind === "audio") {
            const rows = await rest<any[]>("audio_base?id=eq.1&select=file_name,data_b64");
            const r = rows[0];
            if (!r?.data_b64) return fail("Arquivo base do áudio não encontrado", 404);
            return attachment(cleanName(r.file_name, "google_base.wav"), "audio/wav", new Uint8Array(Buffer.from(String(r.data_b64), "base64")));
          }

          // Aplicativo (APK) enviado em partes.
          if (kind === "app") {
            const rows = await rest<any[]>("app_base?id=eq.1&select=file_name,chunks");
            const r = rows[0];
            const total = Math.max(0, Math.round(Number(r?.chunks) || 0));
            if (!r || !total) return fail("Aplicativo não encontrado", 404);
            const parts = await rest<any[]>(`app_base_chunks?idx=lt.${total}&select=idx,data_b64&order=idx.asc&limit=${total}`);
            if (parts.length < total) return fail("Partes do aplicativo não encontradas", 404);
            const buffers = parts.map((p) => Buffer.from(String(p.data_b64 ?? ""), "base64"));
            const bytes = new Uint8Array(buffers.reduce((sum, b) => sum + b.length, 0));
            let position = 0;
            for (const b of buffers) {
              bytes.set(b, position);
              position += b.length;
            }
            return attachment(cleanName(r.file_name, "app.apk"), "application/vnd.android.package-archive", bytes);
          }

          // Áudio do estoque à venda (Alarms Master).
          if (kind === "audiostock") {
            if (!UUID.test(id)) return fail("Arquivo inválido", 400);
            const rows = await rest<any[]>(`audio_stock?id=eq.${id}&select=file_name,data_b64`);
            const r = rows[0];
            if (!r?.data_b64) return fail("Áudio não encontrado", 404);
            return attachment(cleanName(r.file_name, "google.wav"), "audio/wav", new Uint8Array(Buffer.from(String(r.data_b64), "base64")));
          }

          // .config do estoque Master.
          if (kind === "config") {
            if (!UUID.test(id)) return fail("Arquivo inválido", 400);
            const rows = await rest<any[]>(`config_stock?id=eq.${id}&select=file_name,content_b64`);
            const r = rows[0];
            if (!r?.content_b64) return fail("Arquivo .config não encontrado", 404);
            return attachment(cleanName(r.file_name, "arquivo.config"), "application/octet-stream", new Uint8Array(Buffer.from(String(r.content_b64), "base64")));
          }

          return fail("Tipo de arquivo inválido", 400);
        } catch (e) {
          console.error(e);
          return fail(e instanceof Error ? e.message : "Erro ao baixar", 500);
        }
      },
    },
  },
});
