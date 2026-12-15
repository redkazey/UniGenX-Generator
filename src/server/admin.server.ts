import crypto from "node:crypto";
import { compare, hash } from "bcryptjs";
import { rest } from "./db.server";

const DEFAULT_PASSWORD = "admin@redkazey123";
const DEFAULT_PIN = "1289";

export async function hashSecret(value: string): Promise<string> {
  return hash(value, 12);
}

function safeEqual(a: string, b: string) {
  const x = crypto.createHash("sha256").update(a).digest();
  const y = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

export async function verifySecret(value: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith("plain$")) return safeEqual(value, stored.slice(6));
  if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
    try { return await compare(value, stored); } catch { return false; }
  }
  const [kind, saltHex, hashHex] = stored.split("$");
  if (kind !== "scrypt" || !saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, "hex");
    const got = crypto.scryptSync(value, Buffer.from(saltHex, "hex"), expected.length);
    return expected.length === got.length && crypto.timingSafeEqual(expected, got);
  } catch { return false; }
}

function secret() {
  const configured = process.env["JWT_SECRET"]?.trim();
  if (configured) return configured;
  return crypto.createHash("sha256").update(`UniGenX-admin-session:${DEFAULT_PASSWORD}`).digest("hex");
}

const b64 = (value: string | Buffer) => Buffer.from(value).toString("base64url");

export function signToken(): string {
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(JSON.stringify({ role: "admin", exp: Math.floor(Date.now() / 1000) + 7200 }));
  const signature = crypto.createHmac("sha256", secret()).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${signature}`;
}

export function isAdmin(request: Request): boolean {
  try {
    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const [head, payload, signature] = token.split(".");
    if (!head || !payload || !signature) return false;
    const expected = crypto.createHmac("sha256", secret()).update(`${head}.${payload}`).digest();
    const received = Buffer.from(signature, "base64url");
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return false;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as { role?: string; exp?: number };
    return claims.role === "admin" && typeof claims.exp === "number" && claims.exp > Date.now() / 1000;
  } catch { return false; }
}

const attempts = new Map<string, { count: number; reset: number }>();
export function clientIp(request: Request) {
  return (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local").split(",")[0]?.trim() || "local";
}
export function isLimited(ip: string) {
  const attempt = attempts.get(ip);
  return !!attempt && attempt.reset >= Date.now() && attempt.count >= 5;
}
export function registerFailure(ip: string) {
  const attempt = attempts.get(ip);
  if (!attempt || attempt.reset < Date.now()) attempts.set(ip, { count: 1, reset: Date.now() + 15 * 60 * 1000 });
  else attempt.count += 1;
}
export function clearFailures(ip: string) { attempts.delete(ip); }

type AdminCredentials = { id: string; password_hash: string; pin_hash: string };
const FALLBACK_ADMIN: AdminCredentials = {
  id: "local-default-admin",
  password_hash: `plain$${DEFAULT_PASSWORD}`,
  pin_hash: `plain$${DEFAULT_PIN}`,
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Tempo esgotado ao consultar o banco")), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

async function loadAdmin(): Promise<AdminCredentials> {
  const existing = await rest<any[]>("admins?select=*&limit=1");
  const admin = existing[0];
  if (admin?.password_hash && admin?.pin_hash) {
    const passwordIsHashed = /^\$2[aby]\$/.test(admin.password_hash);
    const pinIsHashed = /^\$2[aby]\$/.test(admin.pin_hash);
    if (passwordIsHashed && pinIsHashed) return admin as AdminCredentials;
    const legacyPasswordMatches = admin.password_hash === DEFAULT_PASSWORD;
    const legacyPinMatches = admin.pin_hash === DEFAULT_PIN;
    if (!legacyPasswordMatches && !legacyPinMatches) return admin as AdminCredentials;
    const updated = await rest<any[]>(`admins?id=eq.${admin.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        password_hash: legacyPasswordMatches ? await hashSecret(DEFAULT_PASSWORD) : admin.password_hash,
        pin_hash: legacyPinMatches ? await hashSecret(DEFAULT_PIN) : admin.pin_hash,
        updated_at: new Date().toISOString(),
      }),
    });
    return (updated[0] ?? admin) as AdminCredentials;
  }
  const created = await rest<any[]>("admins", {
    method: "POST",
    body: JSON.stringify({ password_hash: await hashSecret(DEFAULT_PASSWORD), pin_hash: await hashSecret(DEFAULT_PIN) }),
  });
  if (created[0]) return created[0] as AdminCredentials;
  return FALLBACK_ADMIN;
}

export async function getAdmin(): Promise<AdminCredentials> {
  try {
    return await withTimeout(loadAdmin(), 4000);
  } catch (error) {
    console.warn("Banco indisponível; usando credenciais administrativas iniciais.", error);
    return FALLBACK_ADMIN;
  }
}

