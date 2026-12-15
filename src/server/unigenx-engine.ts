// =====================================================
// UniGenX Engine — geração dos arquivos de configuração
// Roda SOMENTE no backend. Nunca importar este módulo no front.
// =====================================================
import crypto from "node:crypto";

// =====================================================
// CONSTANTES FIXAS (NUNCA ALTERAR, NUNCA TRUNCAR)
// =====================================================
export const BLOCK_0_HEX = "268ea2dd4b1dbec8";

export const BLOCK_1_MAP: Record<string, string> = {
  "0": "b2e21fcbcf6df76d", "1": "920694d567b2a07d", "2": "9b7d9b3e9ec105b3", "3": "98e2032e347b3591",
  "4": "3163c73fbe1a4ffa", "5": "45abc8a31a02ea9f", "6": "a9fb9b1b0249787f", "7": "bfdbe907efc33064",
  "8": "d77d20021f080cab", "9": "2719e91949656f1b", "A": "b73b243532d8502e", "B": "34b9b4bc32d17b8e",
  "C": "8d11170734f47d56", "D": "8487ea725540e922", "E": "414d4d7639f52efb", "F": "3488819e28a84faf",
};

export const BLOCK_2_MAP: Record<string, string> = {
  "0": "ec47a53b333a619e", "1": "2a935d5bbcd64d62", "2": "163c36b43ae1d4fa", "3": "b2c8f1b1b33c9d81",
  "4": "f5dd5a7a8c0cf9b0", "5": "8e54348d52c70597", "6": "4da157ce4aaf762e", "7": "397cf2d9b2390038",
  "8": "3b8def964df8b50a", "9": "1c2c11d4ded14e5a", "A": "ba7c8877b591bb52", "B": "6b50a8b78d6fd8b4",
  "C": "3b5822cbe634c13a", "D": "e02919d91e0a66d3", "E": "52e9caee7f1a51d4", "F": "5c5d710f55cc6978",
};

export const DEFAULT_N_BT =
  "4850736e506341396e713265366a794f4e7075577869356968792b674f674575";

export const DEFAULT_LIVE_DATA = "946b2cd8-d75c-11f0-b76f-a304a7c797c8LiveDataV6;1766172909";
export const SN_LIVE_DATA = "7a87f3be60b460d036caf727599360e7;1794597090";

// =====================================================
// HELPERS
// =====================================================
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min; // INCLUSIVO nos dois extremos
}

// REGRA 2 — Header do .config (formato EXATO, sem toISOString/toLocaleString)
function formatConfigDateHeader(): string {
  const now = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = days[now.getUTCDay()];
  const month = months[now.getUTCMonth()];
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mm = String(now.getUTCMinutes()).padStart(2, "0");
  const ss = String(now.getUTCSeconds()).padStart(2, "0");
  const yyyy = now.getUTCFullYear();
  return `${day} ${month} ${dd} ${hh}:${mm}:${ss} GMT+08:00 ${yyyy}`;
}

// REGRA 1 — TRUQUE base64→hex (bytes do TEXTO base64, NÃO dos bytes originais)
function base64StringToHexBytes(b64: string): string {
  return Buffer.from(b64, "utf-8").toString("hex"); // utf-8, NÃO "base64"
}

// =====================================================
// GERADORES DE TOKENS
// =====================================================
export function generateDeviceIdHex(): string {
  const raw = Buffer.alloc(8);
  for (let i = 0; i < 8; i++) raw[i] = randInt(0, 255);
  const tail = Buffer.from("163c36b43ae1d4fa", "hex"); // 8 bytes fixos
  const combined = Buffer.concat([raw, tail]); // 16 bytes totais
  const b64 = combined.toString("base64"); // ~24 chars
  return base64StringToHexBytes(b64); // 48 chars hex (REGRA 1)
}

export function encodeSnTokenHex(mac: string): string {
  const clean = mac.replace(/:/g, "").toUpperCase();
  const lastByte = clean.length >= 12 ? clean.slice(-2) : "FF";
  const c1 = lastByte.charAt(0);
  const c2 = lastByte.charAt(1);
  const n1 = c1 in BLOCK_1_MAP ? c1 : "6";
  const n2 = c2 in BLOCK_2_MAP ? c2 : "F";
  const hexString = BLOCK_0_HEX + BLOCK_1_MAP[n1] + BLOCK_2_MAP[n2]; // 40 chars hex = 20 bytes
  const b64 = Buffer.from(hexString, "hex").toString("base64"); // ~28 chars
  return base64StringToHexBytes(b64); // 56 chars hex (REGRA 1)
}

export function generateDeviceSn(fixedSerial: string): string {
  const trimmed = fixedSerial.trim();
  // REGRA 3 — range 22660000..22699999 (INCLUSIVO no topo)
  const serial =
    trimmed.length > 0 && /^\d+$/.test(trimmed)
      ? parseInt(trimmed, 10)
      : randInt(22660000, 22699999);
  return "1a.01-25.06-" + String(serial).padStart(8, "0");
}

// =====================================================
// .config / .properties (MESMO CONTEÚDO nos dois)
// =====================================================
export function buildPersonalConfig(mac: string): string {
  const dateHeader = formatConfigDateHeader();
  const deviceId = generateDeviceIdHex();
  const token = encodeSnTokenHex(mac);
  return [
    "#personal info",
    `#${dateHeader}`,
    `key_device_id_unitvfree=${deviceId}`,
    `key_n_bt=${DEFAULT_N_BT}`,
    `key_sn_token_unitvfree=${token}`,
  ].join("\n");
}

// =====================================================
// cache.config.xml — MODO SN (PADRÃO — REGRA 5)
// =====================================================
export function generateXmlSn(sn: string, userId: string, channel: string): string {
  const nowMs = Date.now();
  const col1 = nowMs - randInt(1000, 5000);
  const col2 = col1 + randInt(100, 500);
  const realtime = randInt(5000000, 6000000);
  return `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
<string name="KEY_SP_SN">${sn}</string>
<string name="_free"></string>
<string name="_special"></string>
<string name="Special_root"></string>
<string name="live_last_channel_code">${channel}</string>
<string name="SP_SN_BACKUP">${sn},1</string>
<int name="column_cache_time" value="65" />
<string name="_live"></string>
<string name="key_user_identity">4</string>
<int name="live_last_tab" value="3" />
<int name="recommends_cache_time" value="96" />
<int name="all_Column_key" value="68143" />
<string name="_search"></string>
<long name="service_time_column_new_10002" value="${col2}" />
<long name="service_time_column_new_10001" value="${col1}" />
<long name="dcs_realtime" value="${realtime}" />
<int name="heartbeat_cache_time" value="120" />
<long name="service_time_column_new_10006" value="${col2}" />
<int name="live_last_column_id" value="68143" />
<string name="key_device_id_unitvfree">${userId}</string>
<string name="cache_key_recommend"></string>
<string name="key_user_id">${userId}</string>
<string name="68143">${SN_LIVE_DATA}</string>
<string name="key_renew_flag">0</string>
</map>`;
}

// =====================================================
// cache.config.xml — MODO MAC (alternativo, NÃO é padrão — REGRA 5)
// =====================================================
export function generateXmlMac(mac: string, userId: string, channel: string, uuid: string): string {
  const nowMs = Date.now();
  const col1 = nowMs - randInt(1000, 5000);
  const col2 = col1 + randInt(100, 500);
  const recommends = nowMs - randInt(10000000, 50000000);
  const realtime = randInt(5000000, 6000000);
  return `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
<string name="live_last_channel_code">${channel}</string>
<string name="unitvsiptv_free"></string>
<string name="unitvsiptv_live"></string>
<int name="recommends_cache_time" value="96" />
<int name="all_Column_key" value="68143" />
<long name="service_time_column_10002" value="${col2}" />
<long name="service_time_column_10001" value="${col1}" />
<long name="service_time_column_10006" value="${col2}" />
<int name="live_last_column_id" value="68143" />
<string name="key_user_id">${userId}</string>
<long name="service_time_column_0" value="${nowMs - randInt(100000000, 300000000)}" />
<string name="KEY_SP_SN">${mac}</string>
<string name="SP_SN_BACKUP">${mac},1</string>
<int name="column_cache_time" value="65" />
<string name="key_user_identity">4</string>
<int name="live_last_tab" value="3" />
<int name="heartbeat_cache_time" value="120" />
<long name="dcs_realtime" value="${realtime}" />
<string name="key_n_bt">${uuid}</string>
<string name="key_device_id_unitvfree">${userId}</string>
<string name="68143">${DEFAULT_LIVE_DATA}</string>
<string name="key_renew_flag">0</string>
<long name="service_time_recommends" value="${recommends}" />
</map>`;
}

// =====================================================
// .info (metadados legíveis)
// =====================================================
export function buildInfoFile(folder: string, mode: string, mac: string, userId: string, sn: string): string {
  const dateStr = new Date().toISOString().slice(0, 19).replace("T", " ");
  const lines: string[] = [
    "# UniGenX - Config Generator v2.0",
    `# Gerado em: ${dateStr}`,
    "",
    `Modo: ${mode}`,
    `Pasta: ${folder}`,
    `MAC (usado): ${mac}`,
    `user_id: ${userId}`,
  ];
  if (sn) lines.push(`SN: ${sn}`);
  lines.push(
    "",
    "Arquivos no ZIP:",
    "  - .config",
    "  - .properties",
    "  - cache.config.xml",
    "  - .info",
    "",
    "# App: UniGenX Light",
  );
  return lines.join("\n");
}

// =====================================================
// ORQUESTRADOR — gera todos os arquivos de uma vez
// =====================================================
export interface GenerateInput {
  mac: string;
  folder: string;
  mode: "sn" | "mac";
  userId: string;
  serial: string;
}

export interface GenerateResult {
  configFile: string; // conteúdo do .config
  propertiesFile: string; // = configFile (conteúdo idêntico)
  xmlFile: string; // conteúdo do cache.config.xml
  infoFile: string; // conteúdo do .info
}

export function generateAllFiles(input: GenerateInput): GenerateResult {
  const mac = input.mac.trim().toUpperCase();
  const finalUserId = input.userId.trim() || String(randInt(100000000, 999999999));
  const cleanMac = mac.replace(/[^A-Z0-9]/g, "");

  const configContent = buildPersonalConfig(cleanMac);

  let xmlContent: string;
  let snGerado = "";

  // REGRA 5 — modo padrão é "sn"
  if (input.mode === "sn") {
    snGerado = generateDeviceSn(input.serial);
    xmlContent = generateXmlSn(snGerado, finalUserId, "SBTHD");
  } else {
    const uuid = crypto.randomUUID();
    xmlContent = generateXmlMac(mac, finalUserId, "SBTHD", uuid);
  }

  const infoContent = buildInfoFile(input.folder, input.mode, mac, finalUserId, snGerado);

  return {
    configFile: configContent,
    propertiesFile: configContent, // MESMO conteúdo, não regenerar
    xmlFile: xmlContent,
    infoFile: infoContent,
  };
}
