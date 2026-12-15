export const MAX_CONFIG_SIZE = 1048576;
export type StockSummary = { total: number; available: number; ready: number; used: number; downloads: number; enabled: boolean; price: number; reuseMode: "off" | "manual" | "auto"; reopensAt: string | null };
export function masterAvailable(stock: { enabled: boolean; ready: number; price: number } | undefined): boolean {
  return stock?.enabled === true && stock.ready > 0 && stock.price > 0;
}
export function canReuseFile(mode: StockSummary["reuseMode"], allowed: boolean, available: boolean): boolean {
  return mode !== "off" && allowed && !available;
}
export function reuseDeadline(mode: StockSummary["reuseMode"], emptySince: string | null): string | null {
  return mode === "auto" && emptySince ? new Date(new Date(emptySince).getTime() + 10 * 60000).toISOString() : null;
}
export function stockMessage(available: number): string {
  if (available === 0) return "Estoque esgotado";
  if (available <= 5) return "Últimos lotes";
  if (available > 10) return "Estoque reabastecido";
  return "Estoque disponível";
}
export function validateConfigFile(name: string, size: number): string | null {
  if (!name.toLowerCase().endsWith(".config")) return "Envie apenas arquivos .config";
  if (size === 0) return "O arquivo está vazio";
  if (size > MAX_CONFIG_SIZE) return "Cada .config pode ter até 1 MB";
  return null;
}