import crypto from "node:crypto";

function env(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

export const URL_ENV_NAMES = [
  "SUPABASE_URL",
  "VITE_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "LOVABLE_CLOUD_URL",
  "LOVABLE_CLOUD_SUPABASE_URL",
  "SUPABASE_PROJECT_URL",
  "DATABASE_REST_URL",
];
export const KEY_ENV_NAMES = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SERVICE_ROLE_KEY",
  "SUPABASE_SERVICE_KEY",
  "LOVABLE_CLOUD_SERVICE_ROLE_KEY",
  "LOVABLE_CLOUD_SERVICE_KEY",
];
const ID_ENV_NAMES = ["SUPABASE_PROJECT_ID", "SUPABASE_PROJECT_REF", "VITE_SUPABASE_PROJECT_ID"];

export function resolveDbUrl(): string | undefined {
  const direct = env(...URL_ENV_NAMES);
  if (direct) return direct.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const id = env(...ID_ENV_NAMES);
  return id ? `https://${id}.supabase.co` : undefined;
}

export function resolveDbKey(): string | undefined {
  return env(...KEY_ENV_NAMES);
}

function dbConfig() {
  const url = resolveDbUrl();
  const key = resolveDbKey();
  const missing: string[] = [];
  if (!url) missing.push("URL do banco (SUPABASE_URL)");
  if (!key) missing.push("chave de serviço (SUPABASE_SERVICE_ROLE_KEY)");
  if (missing.length) {
    throw new Error(`Banco não configurado no servidor: falta ${missing.join(" e ")}. Ative o Lovable Cloud no projeto (ele preenche essas variáveis sozinho) e publique de novo.`);
  }
  return { url: url as string, key: key as string };
}

export async function rest<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const { url, key } = dbConfig();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      ...init,
      signal: init.signal ?? controller.signal,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
        ...(init.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`Banco: ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Tempo de resposta do banco excedido");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getSettings() {
  const rows = await rest<any[]>("settings?id=eq.1&select=*");
  return (
    rows[0] ?? { price_config: 9.9, price_zip: 19.9, payment_provider: "mercadopago", dev_mode: false }
  );
}

// Validade dos links de reenvio: a mesma dos links normais (5 minutos).
export const REUSE_MINUTES = 5;

export function reuseExpiresAt(from = Date.now()): string {
  return new Date(from + REUSE_MINUTES * 60000).toISOString();
}

// Marca como pago (idempotente) e gera o token de download (uuid v4, 24h).
export async function markPaid(orderId: string) {
  const now = new Date();
  await rest(`orders?id=eq.${orderId}&status=eq.pending`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "paid",
      paid_at: now.toISOString(),
      download_token: crypto.randomUUID(),
      token_expires_at: new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
    }),
  });
}

export async function markFailed(orderId: string) {
  await rest(`orders?id=eq.${orderId}&status=eq.pending`, {
    method: "PATCH",
    body: JSON.stringify({ status: "failed" }),
  });
}
