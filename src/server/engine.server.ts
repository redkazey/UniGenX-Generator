import crypto from "node:crypto";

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
  "366b36373669396f4b4a396f6a6f456c6b5730374976582b547344706d5a7275654e34567a5777787167516776396148656d565550773d3d";
export const DEFAULT_LIVE_DATA = "946b2cd8-d75c-11f0-b76f-a304a7c797c8LiveDataV6;1766172909";
export const SN_LIVE_DATA = "7a87f3be60b460d036caf727599360e7;1794597090";

export function hexToBytes(hex: string): Buffer {
  return Buffer.from(hex, "hex");
}

function b64Hex(bytes: Buffer): string {
  return Buffer.from(bytes.toString("base64"), "utf8").toString("hex");
}

export function encodeSnTokenHex(mac: string): string {
  const clean = mac.replace(/:/g, "").toUpperCase();
  const p = clean.charAt(clean.length - 2);
  const l = clean.charAt(clean.length - 1);
  const b1 = BLOCK_1_MAP[p];
  const b2 = BLOCK_2_MAP[l];
  if (!b1 || !b2) throw new Error("MAC inválido");
  return b64Hex(hexToBytes(BLOCK_0_HEX + b1 + b2));
}

export function generateDeviceIdHex(): string {
  const bytes = Buffer.concat([crypto.randomBytes(8), hexToBytes("163c36b43ae1d4fa")]);
  return b64Hex(bytes);
}

export function generateDeviceSn(fixedSerial: string): string {
  const s = fixedSerial
    ? fixedSerial.padStart(8, "0")
    : String(crypto.randomInt(22660000, 22700000));
  return `1a.01-25.06-${s}`;
}

function gmt8Date(): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const mons = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n: number) => String(n).padStart(2, "0");
  return `${days[d.getUTCDay()]} ${mons[d.getUTCMonth()]} ${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} GMT+08:00 ${d.getUTCFullYear()}`;
}

export function buildPersonalConfig(mac: string): string {
  return [
    "#personal info",
    `#${gmt8Date()}`,
    `#geracao=${crypto.randomUUID()}`,
    `key_n_bt=${DEFAULT_N_BT}`,
    `key_device_id_unitvfree=${generateDeviceIdHex()}`,
    `key_sn_token_unitvfree=${encodeSnTokenHex(mac)}`,
    "",
  ].join("\n");
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function generateXmlMac(mac: string, userId: string, channel: string, uuid: string): string {
  const now = Date.now();
  return `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <string name="user_id">${esc(userId)}</string>
    <string name="channel">${esc(channel)}</string>
    <string name="uuid">${esc(uuid)}</string>
    <string name="mac">${esc(mac)}</string>
    <string name="live_last_data">${esc(DEFAULT_LIVE_DATA)}</string>
    <string name="live_data_v6">${esc(DEFAULT_LIVE_DATA)}</string>
    <long name="service_time_column_time" value="${now}" />
    <long name="service_time_column_update_time" value="${now}" />
    <long name="service_time_column_expire_time" value="${now + 86400000}" />
    <long name="service_time_column_create_time" value="${now}" />
    <long name="service_time_column_start_time" value="${now}" />
    <long name="live_last_time" value="${now}" />
    <long name="live_last_update_time" value="${now}" />
    <long name="live_last_expire_time" value="${now + 86400000}" />
    <long name="live_last_create_time" value="${now}" />
    <long name="live_last_start_time" value="${now}" />
    <long name="recommends_cache_time" value="${now}" />
    <long name="recommends_update_time" value="${now}" />
    <long name="dcs_realtime" value="${now}" />
    <long name="dcs_realtime_update_time" value="${now}" />
    <long name="dcs_realtime_expire_time" value="${now + 86400000}" />
    <string name="68143">${esc(SN_LIVE_DATA)}</string>
</map>
`;
}

export function generateXmlSn(sn: string, userId: string, channel: string): string {
  const now = Date.now();
  return `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <string name="user_id">${esc(userId)}</string>
    <string name="channel">${esc(channel)}</string>
    <string name="sn">${esc(sn)}</string>
    <string name="68143">${esc(SN_LIVE_DATA)}</string>
    <string name="live_last_data">${esc(DEFAULT_LIVE_DATA)}</string>
    <long name="service_time_column_time" value="${now}" />
    <long name="service_time_column_update_time" value="${now}" />
    <long name="service_time_column_expire_time" value="${now + 86400000}" />
    <long name="service_time_column_create_time" value="${now}" />
    <long name="service_time_column_start_time" value="${now}" />
    <long name="live_last_time" value="${now}" />
    <long name="live_last_update_time" value="${now}" />
    <long name="live_last_expire_time" value="${now + 86400000}" />
    <long name="live_last_create_time" value="${now}" />
    <long name="live_last_start_time" value="${now}" />
    <long name="recommends_cache_time" value="${now}" />
    <long name="dcs_realtime" value="${now}" />
</map>
`;
}

export function buildInfoFile(
  folder: string,
  mode: string,
  mac: string,
  userId: string,
  sn: string,
): string {
  return [
    "# UniGenX - Config Generator v2.0",
    `# Data: ${new Date().toISOString()}`,
    `# Geracao: ${crypto.randomUUID()}`,
    `Modo: ${mode}`,
    `Pasta: ${folder}`,
    `MAC: ${mac}`,
    `user_id: ${userId || "(vazio)"}`,
    `SN: ${sn}`,
    "Arquivos: .config, cache.config.xml, .info",
    "",
  ].join("\n");
}

export function sanitizeFolder(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, "_") || "CONFIG";
}

let crcTable: number[] | null = null;
function crc32(buf: Buffer): number {
  if (!crcTable) {
    crcTable = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable.push(c >>> 0);
    }
  }
  let c = 0xffffffff;
  for (const b of buf) c = (crcTable[(c ^ b) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZip(files: { name: string; data: Buffer }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const crc = crc32(f.data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(f.data.length, 18);
    lh.writeUInt32LE(f.data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    locals.push(lh, name, f.data);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(f.data.length, 20);
    ch.writeUInt32LE(f.data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, name);
    offset += 30 + name.length + f.data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
