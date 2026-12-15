import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import { rest, resolveDbKey, resolveDbUrl } from "./db.server";
import { shouldShowUpdate } from "@/lib/application-update";
import type { AdminApplicationUpdate } from "@/lib/application-update";

export const UPDATE_BUCKET = "application-updates";
type UpdateRow = { version: string; title: string; message: string; active: boolean; storage_path: string | null; file_name: string | null; file_size: number };
export function updateStorage() {
  const url = resolveDbUrl(); const key = resolveDbKey();
  if (!url || !key) throw new Error("Armazenamento não configurado");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(UPDATE_BUCKET);
}
export async function getUpdateRow() {
  const rows = await rest<UpdateRow[]>("application_updates?id=eq.1&select=version,title,message,active,storage_path,file_name,file_size");
  const row = rows[0]; if (!row) throw new Error("Atualização não encontrada"); return row;
}
export function updateInfo(row: UpdateRow): AdminApplicationUpdate {
  return { version: row.version, title: row.title, message: row.message, active: row.active, file: !!row.storage_path, fileName: row.file_name ?? "", size: Number(row.file_size) };
}
function visitorSignature(value: string) {
  const secret = process.env["JWT_SECRET"]?.trim();
  if (!secret) throw new Error("Identificação do navegador não configurada");
  return crypto.createHmac("sha256", secret).update(`update:${value}`).digest("hex");
}
export function updateVisitor(request: Request) {
  const cookie = request.headers.get("cookie")?.split(";").map((p) => p.trim()).find((p) => p.startsWith("update_visitor="))?.slice("update_visitor=".length);
  const [id, signature] = (cookie ?? "").split(".");
  let visitor = id;
  const valid = id && /^[0-9a-f-]{36}$/i.test(id) && signature && /^[0-9a-f]{64}$/.test(signature) && crypto.timingSafeEqual(Buffer.from(visitorSignature(id)), Buffer.from(signature));
  if (!valid) visitor = crypto.randomUUID();
  const hash = crypto.createHash("sha256").update(visitor!).digest("hex");
  const secure = new URL(request.url).protocol === "https:";
  return { hash, cookie: valid ? null : `update_visitor=${visitor}.${visitorSignature(visitor!)}; Path=/; HttpOnly; Max-Age=31536000; ${secure ? "Secure; SameSite=None; Partitioned" : "SameSite=Lax"}` };
}
export async function publicUpdate(hash: string) {
  const row = await getUpdateRow();
  if (!row.active || !row.storage_path) return null;
  const clicks = await rest<{ version: string }[]>(`application_update_clicks?version=eq.${row.version}&visitor_hash=eq.${hash}&select=version&limit=1`);
  if (!shouldShowUpdate(row.active, !!row.storage_path, clicks.length > 0)) return null;
  const { version, title, message, fileName, size } = updateInfo(row);
  return { version, title, message, fileName, size };
}
export async function prepareUpdateDownload(version: string, hash: string) {
  const row = await getUpdateRow();
  if (!row.active || !row.storage_path || row.version !== version) throw new Error("Esta atualização não está mais disponível. Atualize a página.");
  const name = (row.file_name ?? "update.apk").replace(/[^\w.\- ]/g, "_");
  const { data, error } = await updateStorage().createSignedUrl(row.storage_path, 120, { download: name });
  if (error || !data) throw new Error("Não foi possível liberar o APK. Tente novamente.");
  await rest("application_update_clicks?on_conflict=version,visitor_hash", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ version, visitor_hash: hash }) });
  return data.signedUrl;
}
