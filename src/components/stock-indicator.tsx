import { stockMessage } from "@/lib/stock";
export function StockIndicator({ available }: { available: number }) {
  return <div className="mb-4 rounded-xl border p-3" style={{ borderColor: "var(--promo-border)", background: "var(--promo-background)", color: "var(--promo-foreground)" }} role="status"><p className="text-sm font-bold">{stockMessage(available)}</p><p className="text-xs">.config Master: <strong>{available}</strong> {available === 1 ? "arquivo disponível" : "arquivos disponíveis"}</p></div>;
}