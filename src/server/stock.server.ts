import { rest } from "./db.server";
import type { StockSummary } from "@/lib/stock";
import { reuseDeadline } from "@/lib/stock";

export async function getStockSummary(sharedSettings?: any): Promise<StockSummary> {
  const [summary, settings] = await Promise.all([
    rest<Omit<StockSummary, "enabled">>("rpc/config_stock_summary", { method: "POST", body: "{}" }),
    sharedSettings ? Promise.resolve([sharedSettings]) : rest<{ price_master: number; config_stock_enabled: boolean; config_stock_reuse_mode: StockSummary["reuseMode"]; config_stock_empty_since: string | null }[]>("settings?id=eq.1&select=price_master,config_stock_enabled,config_stock_reuse_mode,config_stock_empty_since"),
  ]);
  const s = settings[0];
  return { ...summary, price: Number(s?.price_master) || 0, enabled: s?.config_stock_enabled === true, reuseMode: s?.config_stock_reuse_mode ?? "manual", reopensAt: reuseDeadline(s?.config_stock_reuse_mode ?? "manual", s?.config_stock_empty_since ?? null) };
}

export async function reserveMaster(orderId: string, units = 1) {
  for (let i = 0; i < units; i++) {
    const reserved = await rest<boolean>("rpc/reserve_config_stock", { method: "POST", body: JSON.stringify({ p_order: orderId }) });
    if (!reserved) throw new Error(units > 1 ? `Estoque Master insuficiente para ${units} unidades. Nenhum pagamento foi iniciado.` : "Estoque Master esgotado. Nenhum pagamento foi iniciado.");
  }
}

export async function downloadMaster(token: string) {
  const file = await rest<{ name: string; data: string }>("rpc/consume_config_stock", { method: "POST", body: JSON.stringify({ p_token: token }) });
  return { name: file.name, data: Buffer.from(file.data, "base64"), mime: "application/octet-stream" };
}