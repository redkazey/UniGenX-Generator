import { createFileRoute } from "@tanstack/react-router";
import { validateConfigFile, MAX_CONFIG_SIZE } from "@/lib/stock";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f-]{36}$/i;

// Devolve ao estoque os arquivos já entregues com retorno permitido depois do tempo definido no painel.
const sweepAuto = async () => {
  try {
    const { rest } = await import("@/server/db.server");
    const row = await rest<any[]>("settings?id=eq.1&select=config_stock_reuse_mode,config_stock_reuse_seconds").then((r) => r[0] ?? null).catch(() => null);
    if (!row || row.config_stock_reuse_mode !== "auto") return;
    const seconds = Math.min(86400, Math.max(1, Math.round(Number(row.config_stock_reuse_seconds) || 600)));
    const cutoff = new Date(Date.now() - seconds * 1000).toISOString();
    const due = await rest<any[]>(`config_stock?available=eq.false&reuse_allowed=eq.true&last_downloaded_at=lt.${encodeURIComponent(cutoff)}&select=id,reuse_count&limit=200`).catch(() => [] as any[]);
    for (const f of due) {
      const changed = await rest<boolean>("rpc/reuse_config_stock", { method: "POST", body: JSON.stringify({ p_id: f.id }) }).catch(() => false);
      if (changed) await rest(`config_stock?id=eq.${f.id}`, { method: "PATCH", body: JSON.stringify({ reuse_count: Number(f.reuse_count ?? 0) + 1, returned_at: new Date().toISOString() }) }).catch(() => {});
    }
  } catch { /* retorno automático é opcional */ }
};

export const Route = createFileRoute("/api/admin-stock")({ server: { handlers: {
  GET: async ({ request }) => {
    const { isAdmin } = await import("@/server/admin.server");
    if (!isAdmin(request)) return json({ error: "Não autorizado" }, 401);
    try {
      const { rest } = await import("@/server/db.server");
      const { getStockSummary } = await import("@/server/stock.server");
      await sweepAuto();
      const raw = Number(new URL(request.url).searchParams.get("offset") ?? 0);
      const offset = Number.isSafeInteger(raw) && raw >= 0 ? raw : 0;
      const summary = await getStockSummary();
      const files = await rest(`config_stock?select=id,file_name,size,available,download_count,last_downloaded_at,created_at,reuse_allowed,reuse_count,returned_at&order=created_at.desc,id.desc&limit=40&offset=${offset}`);
      const cfg = await rest<any[]>("settings?id=eq.1&select=config_stock_display,config_stock_reuse_seconds,config_stock_reuse_mode").then((r) => r[0] ?? null).catch(() => null);
      const settings = {
        display: Math.max(0, Math.round(Number(cfg?.config_stock_display) || 0)),
        seconds: Math.min(86400, Math.max(1, Math.round(Number(cfg?.config_stock_reuse_seconds) || 600))),
        mode: cfg?.config_stock_reuse_mode ?? "off",
      };
      return json({ files, summary, settings });
    } catch { return json({ error: "Não foi possível carregar o estoque" }, 500); }
  },
  POST: async ({ request }) => {
    const { isAdmin } = await import("@/server/admin.server");
    if (!isAdmin(request)) return json({ error: "Não autorizado" }, 401);
    try {
      const { rest } = await import("@/server/db.server");
      await sweepAuto();
      if (request.headers.get("Content-Type")?.includes("multipart/form-data")) {
        if (Number(request.headers.get("Content-Length")) > MAX_CONFIG_SIZE + 65536) return json({ error: "Cada .config pode ter até 1 MB" }, 413);
        // Bound the body even when the caller omits Content-Length.
        const reader = request.body?.getReader();
        if (!reader) return json({ error: "Arquivo ausente" }, 400);
        const chunks: Uint8Array[] = []; let length = 0;
        while (true) {
          const next = await reader.read(); if (next.done) break;
          length += next.value.length;
          if (length > MAX_CONFIG_SIZE + 65536) { await reader.cancel(); return json({ error: "Cada .config pode ter até 1 MB" }, 413); }
          chunks.push(next.value);
        }
        const bytes = new Uint8Array(length); let position = 0;
        for (const chunk of chunks) { bytes.set(chunk, position); position += chunk.length; }
        const form = await new Response(bytes, { headers: { "Content-Type": request.headers.get("Content-Type")! } }).formData();
        const file = form.get("file");
        if (!(file instanceof File)) return json({ error: "Arquivo ausente" }, 400);
        const error = validateConfigFile(file.name, file.size);
        if (error) return json({ error }, 400);
        const content = new Uint8Array(await file.arrayBuffer());
        const crypto = await import("node:crypto");
        const hash = crypto.createHash("sha256").update(content).digest("hex");
        const existing = await rest<any[]>(`config_stock?content_hash=eq.${hash}&select=id&limit=1`);
        if (existing.length) return json({ duplicate: true });
        try {
          await rest("config_stock", { method: "POST", body: JSON.stringify({ file_name: file.name.replace(/[\r\n"\\/]/g, "_").slice(0, 200), size: file.size, content_b64: Buffer.from(content).toString("base64"), content_hash: hash }) });
        } catch (error) {
          if (String(error).includes("23505")) return json({ duplicate: true });
          throw error;
        }
        return json({ ok: true });
      }
      const b = await request.json();
      if (b.action === "reuse-mode" && ["off", "manual", "auto"].includes(b.mode)) {
        await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ config_stock_reuse_mode: b.mode }) });
        return json({ ok: true });
      }
      if (b.action === "reuse-allowed" && UUID.test(String(b.id)) && typeof b.allowed === "boolean") {
        await rest(`config_stock?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ reuse_allowed: b.allowed }) });
        return json({ ok: true });
      }
      if (b.action === "reuse" && UUID.test(String(b.id))) {
        const changed = await rest<boolean>("rpc/reuse_config_stock", { method: "POST", body: JSON.stringify({ p_id: b.id }) });
        if (changed) {
          const cur = await rest<{ reuse_count: number }[]>(`config_stock?id=eq.${b.id}&select=reuse_count`).catch(() => [] as { reuse_count: number }[]);
          await rest(`config_stock?id=eq.${b.id}`, { method: "PATCH", body: JSON.stringify({ reuse_count: Number(cur[0]?.reuse_count ?? 0) + 1, returned_at: new Date().toISOString() }) }).catch(() => {});
        }
        return json({ ok: changed });
      }
      if (b.action === "enabled" && typeof b.enabled === "boolean") {
        await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ config_stock_enabled: b.enabled }) });
        return json({ ok: true });
      }
      if (b.action === "display-save") {
        const shown = Math.max(0, Math.round(Number(b.value) || 0));
        await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ config_stock_display: shown }) });
        return json({ ok: true });
      }
      if (b.action === "reuse-seconds-save") {
        const seconds = Math.min(86400, Math.max(1, Math.round(Number(b.seconds) || 600)));
        await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ config_stock_reuse_seconds: seconds }) });
        return json({ ok: true });
      }
      if (b.action === "delete" && UUID.test(String(b.id))) {
        await rest(`config_stock_downloads?stock_id=eq.${b.id}`, { method: "DELETE" }).catch(() => {});
        await rest(`config_stock?id=eq.${b.id}`, { method: "DELETE" });
        return json({ ok: true });
      }
      if (b.action === "delete-all") {
        await rest("config_stock_downloads?stock_id=not.is.null", { method: "DELETE" }).catch(() => {});
        await rest("config_stock?id=not.is.null", { method: "DELETE" });
        return json({ ok: true });
      }
      return json({ error: "Ação inválida" }, 400);
    } catch { return json({ error: "Não foi possível atualizar o estoque" }, 500); }
  },
} } });
