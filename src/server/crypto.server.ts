import crypto from "node:crypto";

function key() {
  const k = process.env["ENCRYPTION_KEY"];
  if (!k) throw new Error("ENCRYPTION_KEY não configurada");
  return crypto.createHash("sha256").update(k).digest();
}

export function encrypt(text: string) {
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv("aes-256-cbc", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `${iv.toString("hex")}:${enc.toString("hex")}`;
}

export function decrypt(payload: string) {
  const [iv, data] = payload.split(":");
  if (!iv || !data) throw new Error("Payload criptografado inválido");
  const d = crypto.createDecipheriv("aes-256-cbc", key(), Buffer.from(iv, "hex"));
  return Buffer.concat([d.update(Buffer.from(data, "hex")), d.final()]).toString("utf8");
}
