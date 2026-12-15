import crypto from "node:crypto";
import { rest } from "./db.server";
import { decrypt } from "./crypto.server";
import { buildZip, sanitizeFolder } from "./engine.server";

export async function loadPaidOrder(token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(token)) throw new Error("Token inválido");
  const rows = await rest<any[]>(`orders?download_token=eq.${token}&select=*`);
  const o = rows[0];
  if (!o) throw new Error("Token não encontrado");
  if (o.status !== "paid") throw new Error("Pagamento não aprovado");
  if (downloadsLeft(o) <= 0) throw new Error("Este link já foi utilizado e não está mais disponível");
  return { order: o, mac: decrypt(o.mac_encrypted) as string };
}

// Quantos downloads ainda restam no link. Pedidos antigos (sem contagem) valem 1.
function downloadsLeft(o: any): number {
  if (o.downloads_left == null) return o.downloaded_at ? 0 : 1;
  return Math.max(0, Number(o.downloads_left) || 0);
}

// Consome um download do link: pedidos com várias unidades liberam um arquivo por clique.
export async function consumeDownload(token: string) {
  const rows = await rest<any[]>(`orders?download_token=eq.${token}&status=eq.paid&select=id,downloads_left,downloaded_at`);
  const o = rows[0];
  if (!o) throw new Error("Este link já foi utilizado e não está mais disponível");
  const left = downloadsLeft(o);
  if (left <= 0) throw new Error("Este link já foi utilizado e não está mais disponível");
  const guard = o.downloads_left == null ? "&downloaded_at=is.null" : `&downloads_left=eq.${left}`;
  const upd = await rest<any[]>(`orders?id=eq.${o.id}&status=eq.paid${guard}`, {
    method: "PATCH",
    body: JSON.stringify({ downloaded_at: new Date().toISOString(), ...(o.downloads_left == null ? {} : { downloads_left: left - 1 }) }),
  });
  if (!upd.length) throw new Error("Este link já foi utilizado e não está mais disponível");
}

// =====================================================
// Geração dos arquivos
// Modo MAC: usa o MAC informado e o .config TEM key_n_bt.
// Modo Master (sem MAC): gera um SN e o .config NÃO tem key_n_bt.
// =====================================================
const CHANNEL_CODE = "pt_C332944FE3AD8F7BE44_720p";
const FINAL_TOKEN = "7a87f3be60b460d036caf727599360e7";
// Tamanho da string hexadecimal que fica no fim do google_base.wav.
const AUDIO_TAIL_HEX_LEN = 96;

export type GenMode = "mac" | "master";

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Bytes aleatórios -> Base64 -> Hexadecimal (hex do TEXTO base64).
function randomHexFromBytes(byteCount: number): string {
  const b64 = crypto.randomBytes(byteCount).toString("base64");
  return Buffer.from(b64, "utf8").toString("hex");
}

// Data no formato Java: Fri Nov 06 01:10:12 GMT-02:00 2026
function javaDateHeader(): string {
  const d = new Date(Date.now() - 2 * 3600 * 1000);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n: number) => String(n).padStart(2, "0");
  return `${days[d.getUTCDay()]} ${months[d.getUTCMonth()]} ${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} GMT-02:00 ${d.getUTCFullYear()}`;
}

function randomSerial(): string {
  return `1a.01-25.06-${String(randInt(22660000, 22699999)).padStart(8, "0")}`;
}

function resolveMode(mac: string): GenMode {
  const v = String(mac ?? "").trim();
  // Sem MAC (ou marcador interno de pedido sem MAC) = modo Master (SN).
  return v.length > 0 && v !== "__MASTER__" ? "mac" : "master";
}

function resolveIdentifier(mac: string, mode: GenMode): string {
  // Modo MAC: usa o MAC informado. Modo Master (sem MAC): sorteia um SN.
  return mode === "mac" ? String(mac).trim().toUpperCase() : randomSerial();
}

function resolveUserId(o: any): string {
  return String(o.user_id_custom ?? "").trim() || String(randInt(100000000, 999999999));
}

// .config / .properties
// Modo MAC: tem key_n_bt (32 bytes aleatórios -> Base64 -> Hex).
// Modo Master: NUNCA tem a linha key_n_bt.
export function buildConfigFile(mode: GenMode): string {
  const lines = [
    "#personal info",
    `#${javaDateHeader()}`,
    `key_device_id_unitvfree=${randomHexFromBytes(16)}`,
  ];
  if (mode === "mac") lines.push(`key_n_bt=${randomHexFromBytes(32)}`);
  lines.push(`key_sn_token_unitvfree=${randomHexFromBytes(32)}`, "");
  return lines.join("\n");
}

// cache.config.xml — estrutura única para os dois modos; key_n_bt é um UUID v4 novo.
export function buildCacheXml(identifier: string, userId: string): string {
  const now = Date.now();
  const t1 = now - randInt(1000, 5000);
  const t2 = t1 + randInt(100, 500);
  const realtime = randInt(5000000, 6000000);
  const seg = Math.floor(now / 1000);
  const uuid = crypto.randomUUID();
  return `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <string name="live_last_channel_code">${CHANNEL_CODE}</string>
    <int name="recommends_cache_time" value="96" />
    <int name="all_Column_key" value="68143" />
    <int name="live_last_column_id" value="68143" />
    <string name="key_user_id">${userId}</string>
    <string name="KEY_SP_SN">${identifier}</string>
    <string name="_free"></string>
    <string name="_special"></string>
    <string name="Special_root"></string>
    <string name="SP_SN_BACKUP">${identifier},1</string>
    <int name="column_cache_time" value="65" />
    <string name="_live"></string>
    <string name="key_user_identity">4</string>
    <int name="live_last_tab" value="3" />
    <string name="_search"></string>
    <long name="service_time_column_new_10002" value="${t2}" />
    <long name="service_time_column_new_10001" value="${t1}" />
    <int name="heartbeat_cache_time" value="120" />
    <long name="dcs_realtime" value="${realtime}" />
    <long name="service_time_column_new_10006" value="${t2}" />
    <string name="key_n_bt">${uuid}</string>
    <string name="key_device_id_unitvfree">${userId}</string>
    <string name="cache_key_recommend"></string>
    <string name="68143">${FINAL_TOKEN};${seg}</string>
    <string name="key_renew_flag">0</string>
</map>
`;
}

function buildInfoFile(folder: string, mode: GenMode, identifier: string, userId: string): string {
  return [
    "# UniGenX - Config Generator v2.0",
    `# Gerado em: ${new Date().toISOString().slice(0, 19).replace("T", " ")}`,
    "",
    `Pasta: ${folder}`,
    `Modo: ${mode === "mac" ? "MAC" : "Master (SN)"}`,
    `Identificador (MAC/SN): ${identifier}`,
    `user_id: ${userId}`,
    "",
    "Arquivos no ZIP:",
    "  - .config",
    "  - .properties",
    "  - cache.config.xml",
    "  - .info",
    "",
  ].join("\n");
}

// Recalcula o cabeçalho RIFF: ChunkSize (bytes 4-8) e Subchunk2Size (bytes 40-44).
function fixRiffHeader(buf: Buffer): Buffer {
  if (buf.length < 44) return buf;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") return buf;
  buf.writeUInt32LE(buf.length - 8, 4);
  buf.writeUInt32LE(buf.length - 44, 40);
  return buf;
}

// Áudio: troca a string hexadecimal do fim do google_base.wav por uma nova aleatória
// (32 bytes -> Base64 -> Hex) e recalcula o cabeçalho RIFF.
export async function buildAudio(_o: any, _mac: string) {
  const rows = await rest<any[]>("audio_base?id=eq.1&select=data_b64");
  const b64 = rows[0]?.data_b64;
  if (!b64) throw new Error("Arquivo base do áudio não está disponível");
  const base = Buffer.from(String(b64), "base64");
  if (base.length <= AUDIO_TAIL_HEX_LEN) throw new Error("Arquivo base do áudio inválido");
  const newHex = randomHexFromBytes(32);
  const head = base.subarray(0, base.length - AUDIO_TAIL_HEX_LEN);
  const out = Buffer.concat([head, Buffer.from(newHex, "utf8")]);
  return { name: "google.wav", mime: "audio/wav", data: fixRiffHeader(out) };
}

// Monta o arquivo final do pedido. Tudo é gerado de novo a cada download.
export function buildFiles(o: any, mac: string) {
  const folder = sanitizeFolder(o.folder_name ?? "CONFIG");
  const stamp = Date.now();
  const mode = resolveMode(mac);
  const identifier = resolveIdentifier(mac, mode);
  const userId = resolveUserId(o);
  const configContent = buildConfigFile(mode);

  // Botão A: só o .config
  if (o.type === "config") {
    return {
      name: `${folder}_${stamp}.config`,
      mime: "application/octet-stream",
      data: Buffer.from(configContent, "utf8"),
    };
  }

  // Botão C: só o cache.config.xml
  if (o.type === "xml") {
    return {
      name: `${folder}_${stamp}_cache.config.xml`,
      mime: "application/xml",
      data: Buffer.from(buildCacheXml(identifier, userId), "utf8"),
    };
  }

  // Botão B: ZIP completo (.config e .properties com conteúdo idêntico)
  return {
    name: `${folder}_${stamp}.zip`,
    mime: "application/zip",
    data: buildZip([
      { name: ".config", data: Buffer.from(configContent, "utf8") },
      { name: ".properties", data: Buffer.from(configContent, "utf8") },
      { name: "cache.config.xml", data: Buffer.from(buildCacheXml(identifier, userId), "utf8") },
      { name: ".info", data: Buffer.from(buildInfoFile(folder, mode, identifier, userId), "utf8") },
    ]),
  };
}

// Aplicativo (APK) enviado pelo painel: entregue em partes, sem carregar o arquivo inteiro na memória.
export async function buildAppFile() {
  const { getAppInfo, streamApp, appFileName } = await import("./app.server");
  const info = await getAppInfo();
  if (!info.file) throw new Error("Aplicativo indisponível no momento");
  return {
    name: appFileName(info),
    mime: "application/vnd.android.package-archive",
    stream: streamApp(info),
  };
}

// Download individual: "xml" (cache.config.xml) ou "config" (.config).
export function buildSingleFile(o: any, mac: string, file: string) {
  const folder = sanitizeFolder(o.folder_name ?? "CONFIG");
  const stamp = Date.now();
  const mode = resolveMode(mac);
  const identifier = resolveIdentifier(mac, mode);
  const userId = resolveUserId(o);

  if (file === "xml") {
    return {
      name: `${folder}_${stamp}_cache.config.xml`,
      mime: "application/xml",
      data: Buffer.from(buildCacheXml(identifier, userId), "utf8"),
    };
  }
  if (file === "config") {
    return {
      name: `${folder}_${stamp}.config`,
      mime: "application/octet-stream",
      data: Buffer.from(buildConfigFile(mode), "utf8"),
    };
  }
  throw new Error("Arquivo inválido");
}
