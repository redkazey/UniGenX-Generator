import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { updateUploadSchema, updateSaveSchema, updateFinishSchema } from "@/lib/application-update";
const schema = z.discriminatedUnion("action", [updateUploadSchema, updateSaveSchema, updateFinishSchema, z.object({ action: z.literal("remove") })]);
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const Route = createFileRoute("/api/admin-update")({ server: { handlers: {
  GET: async ({ request }) => {
    const { isAdmin } = await import("@/server/admin.server");
    if (!isAdmin(request)) return json({ error: "Não autorizado" }, 401);
    try { const { getUpdateRow, updateInfo } = await import("@/server/application-update.server"); return json(updateInfo(await getUpdateRow())); }
    catch { return json({ error: "Não foi possível carregar a atualização" }, 503); }
  },
  POST: async ({ request }) => {
    const { isAdmin } = await import("@/server/admin.server");
    if (!isAdmin(request)) return json({ error: "Não autorizado" }, 401);
    if (Number(request.headers.get("content-length")) > 10000) return json({ error: "Envio inválido" }, 413);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return json({ error: "Confira o APK, o título e o tamanho dos campos (até 200 MB)." }, 400);
    try {
      const b = parsed.data;
      const { rest } = await import("@/server/db.server");
      const { getUpdateRow, updateStorage } = await import("@/server/application-update.server");
      if (b.action === "upload") {
        const path = `updates/${crypto.randomUUID()}.apk`;
        const { data, error } = await updateStorage().createSignedUploadUrl(path);
        if (error || !data) throw new Error("Não foi possível iniciar o envio");
        return json({ path, signedUrl: data.signedUrl });
      }
      if (b.action === "finish") {
        const storage = updateStorage();
        const filename = b.path.slice("updates/".length);
        const { data: files, error } = await storage.list("updates", { search: filename, limit: 1 });
        const file = files?.find((f) => f.name === filename);
        if (error || !file || Number(file.metadata?.["size"]) !== b.size) throw new Error("O envio do APK não terminou. Tente novamente.");
        const { data: signed, error: signError } = await storage.createSignedUrl(b.path, 60);
        if (signError || !signed) throw new Error("Falha ao conferir o APK");
        const header = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-3" } });
        if (header.status !== 206) { await header.body?.cancel(); throw new Error("Não foi possível validar o arquivo enviado"); }
        const bytes = new Uint8Array(await header.arrayBuffer());
        if (bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4) throw new Error("O arquivo não tem o formato de um APK. Envie o APK original.");
        const previous = await getUpdateRow();
        await rest("application_updates?id=eq.1", { method: "PATCH", body: JSON.stringify({ version: crypto.randomUUID(), storage_path: b.path, file_name: b.name, file_size: b.size, active: false, updated_at: new Date().toISOString() }) });
        if (previous.storage_path && previous.storage_path !== b.path) await storage.remove([previous.storage_path]);
      } else if (b.action === "save") {
        const row = await getUpdateRow();
        if (b.active && !row.storage_path) throw new Error("Envie o APK antes de ativar o aviso");
        await rest("application_updates?id=eq.1", { method: "PATCH", body: JSON.stringify({ title: b.title, message: b.message, active: b.active, updated_at: new Date().toISOString() }) });
      } else {
        await rest("application_updates?id=eq.1", { method: "PATCH", body: JSON.stringify({ active: false, updated_at: new Date().toISOString() }) });
      }
      return json({ ok: true });
    } catch (error) { return json({ error: error instanceof Error ? error.message : "Falha ao salvar a atualização" }, 400); }
  },
} } });
