import crypto from "node:crypto";
import { rest } from "./db.server";

type ProviderConfig = {
  mercadopago_access_token: string | null;
  mercadopago_public_key: string | null;
  mercadopago_webhook_secret: string | null;
  infinitypay_api_key: string | null;
  infinitypay_handle: string | null;
  infinitypay_webhook_secret: string | null;
};

const FIELDS = [
  "mercadopago_access_token", "mercadopago_public_key", "mercadopago_webhook_secret",
  "infinitypay_api_key", "infinitypay_handle", "infinitypay_webhook_secret",
] as const;

function key() {
  const configured = process.env["ENCRYPTION_KEY"];
  if (!configured) throw new Error("ENCRYPTION_KEY não configurada");
  return crypto.createHash("sha256").update(configured).digest();
}

function encrypt(value: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
}

function decrypt(value: string) {
  const [iv, tag, data] = value.split(".");
  if (!iv || !tag || !data) return "";
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

export async function getProviderConfig(): Promise<ProviderConfig> {
  const rows = await rest<any[]>("provider_configs?id=eq.1&select=*");
  const row = rows[0] ?? {};
  const result: any = {};
  for (const name of FIELDS) {
    const raw = row[name];
    if (typeof raw !== "string" || !raw) { result[name] = null; continue; }
    try { result[name] = decrypt(raw) || null; } catch (error) { console.error(`Falha ao ler ${name}`, error); result[name] = null; }
  }
  return result as ProviderConfig;
}

export async function saveProviderConfig(values: Partial<ProviderConfig>) {
  const payload: Record<string, string> = { updated_at: new Date().toISOString() };
  for (const [name, value] of Object.entries(values)) if (value) payload[name] = encrypt(String(value));
  const existing = await rest<any[]>("provider_configs?id=eq.1&select=id");
  if (!existing || existing.length === 0) {
    await rest("provider_configs", { method: "POST", body: JSON.stringify({ id: 1, ...payload }) });
  } else {
    await rest("provider_configs?id=eq.1", { method: "PATCH", body: JSON.stringify(payload) });
  }
}

export function maskSecret(value: string | null | undefined) {
  if (!value) return "";
  if (value.length <= 8) return "••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}
