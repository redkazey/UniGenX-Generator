import { rest } from "./db.server";

async function cfg() {
  const r = await rest<any[]>("settings?id=eq.1&select=enable_audio_stock,price_audio_stock,audio_stock_display,audio_reuse_seconds").then((x) => x[0]).catch(() => null);
  return {
    enabled: r?.enable_audio_stock === true,
    price: Math.max(0, Number(r?.price_audio_stock) || 0),
    display: Math.max(0, Math.round(Number(r?.audio_stock_display) || 0)),
    seconds: Math.max(1, Math.round(Number(r?.audio_reuse_seconds) || 600)),
  };
}

// Reservas vencidas de pedidos NÃO pagos voltam para a venda.
export async function freeExpired() {
  const iso = new Date().toISOString();
  const rows = await rest<any[]>(`audio_stock?status=eq.reserved&reserved_until=lt.${encodeURIComponent(iso)}&select=id,order_id`).catch(() => [] as any[]);
  for (const r of rows) {
    if (r.order_id) {
      const o = await rest<any[]>(`orders?id=eq.${r.order_id}&select=status`).catch(() => [] as any[]);
      if (o[0]?.status === "paid") continue;
    }
    await rest(`audio_stock?id=eq.${r.id}&status=eq.reserved`, { method: "PATCH", body: JSON.stringify({ status: "ready", order_id: null, reserved_until: null }) });
  }
}

export async function getSummary() {
  await freeExpired();
  const c = await cfg();
  const files = await rest<any[]>("audio_stock?select=id,file_name,size,status,reuse_allowed,reuse_count,returned_at,created_at&order=created_at.desc&limit=500").catch(() => [] as any[]);
  const ready = files.filter((f) => f.status === "ready").length;
  return { ...c, ready, reserved: files.filter((f) => f.status === "reserved").length, sold: files.filter((f) => f.status === "sold").length, shown: c.display > 0 ? c.display : ready, files };
}

export async function audioStockAvailable() {
  const s = await getSummary();
  return { enabled: s.enabled, ready: s.ready, price: s.price };
}

export async function reserveAudioStock(orderId: string, units = 1) {
  const c = await cfg();
  let done = 0;
  for (let i = 0; i < units * 3 && done < units; i++) {
    const rows = await rest<any[]>("audio_stock?status=eq.ready&select=id&order=created_at.asc&limit=1");
    if (!rows[0]) break;
    const upd = await rest<any[]>(`audio_stock?id=eq.${rows[0].id}&status=eq.ready`, { method: "PATCH", body: JSON.stringify({ status: "reserved", order_id: orderId, reserved_until: new Date(Date.now() + c.seconds * 1000).toISOString() }) });
    if (upd.length) done += 1;
  }
  if (done < units) throw new Error(`Estoque de áudio insuficiente para ${units} unidades`);
}

export async function takeAudioStock(orderId: string) {
  // Cada download entrega um arquivo reservado diferente do mesmo pedido.
  const rows = await rest<any[]>(`audio_stock?order_id=eq.${orderId}&status=eq.reserved&select=id,file_name,data_b64&limit=1`);
  const r = rows[0];
  if (!r) throw new Error("Áudio indisponível para este pedido");
  await rest(`audio_stock?id=eq.${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "sold", sold_at: new Date().toISOString() }) });
  return { name: String(r.file_name || "google.wav"), mime: "audio/wav", data: Buffer.from(String(r.data_b64), "base64") };
}

export async function handleAdmin(b: any) {
  const now = new Date().toISOString();
  if (b.action === "audio-stock-list") return { ok: true, ...(await getSummary()) };
  if (b.action === "audio-stock-upload") {
    const buf = Buffer.from(String(b.data ?? ""), "base64");
    if (buf.length < 44 || buf.subarray(0, 4).toString("latin1") !== "RIFF") throw new Error("Envie um arquivo .wav válido");
    await rest("audio_stock", { method: "POST", body: JSON.stringify({ file_name: String(b.name ?? "google.wav").slice(0, 120), size: buf.length, data_b64: buf.toString("base64") }) });
    return { ok: true };
  }
  if (b.action === "audio-stock-delete") {
    if (b.all === true) await rest("audio_stock?id=not.is.null", { method: "DELETE" });
    else await rest(`audio_stock?id=eq.${encodeURIComponent(String(b.id))}`, { method: "DELETE" });
    return { ok: true };
  }
  if (b.action === "audio-stock-reuse-allowed") {
    await rest(`audio_stock?id=eq.${encodeURIComponent(String(b.id))}`, { method: "PATCH", body: JSON.stringify({ reuse_allowed: b.allowed === true }) });
    return { ok: true };
  }
  if (b.action === "audio-stock-return") {
    const filter = b.all === true ? "status=eq.sold&reuse_allowed=is.true" : `id=eq.${encodeURIComponent(String(b.id))}&status=eq.sold&reuse_allowed=is.true`;
    const rows = await rest<any[]>(`audio_stock?${filter}&select=id,reuse_count`).catch(() => [] as any[]);
    for (const r of rows) {
      await rest(`audio_stock?id=eq.${encodeURIComponent(String(r.id))}&status=eq.sold`, { method: "PATCH", body: JSON.stringify({ status: "ready", order_id: null, reserved_until: null, sold_at: null, reuse_count: Number(r.reuse_count ?? 0) + 1, returned_at: now }) });
    }
    return { ok: true, returned: rows.length };
  }
  if (b.action === "audio-stock-save") {
    await rest("settings?id=eq.1", { method: "PATCH", body: JSON.stringify({ enable_audio_stock: b.active === true, price_audio_stock: Math.max(0, Number(b.price) || 0), audio_stock_display: Math.max(0, Math.round(Number(b.display) || 0)), audio_reuse_seconds: Math.min(86400, Math.max(1, Math.round(Number(b.seconds) || 600))), updated_at: now }) });
    return { ok: true };
  }
  throw new Error("Ação inválida");
}

// Resumo público: contagem no banco, sem listas nem conteúdo de arquivos.
export async function getPublicAudioSummary(sharedSettings?: any) {
  const [counts, rows] = await Promise.all([
    rest<{ ready: number }>("rpc/audio_stock_public_summary", { method: "POST", body: "{}" }),
    sharedSettings ? Promise.resolve([sharedSettings]) : rest<any[]>("settings?id=eq.1&select=enable_audio_stock,price_audio_stock,audio_stock_display"),
  ]);
  const s = rows[0]; const ready = Number(counts.ready) || 0;
  const display = Math.max(0, Math.round(Number(s?.audio_stock_display) || 0));
  return { enabled: s?.enable_audio_stock === true && ready > 0, price: Math.max(0, Number(s?.price_audio_stock) || 0), ready, shown: display > 0 ? display : ready };
}
