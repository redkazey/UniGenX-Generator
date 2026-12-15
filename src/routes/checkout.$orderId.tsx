import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Toaster, toast } from "sonner";

export const Route = createFileRoute("/checkout/$orderId")({
  head: () => ({ meta: [{ title: "Pagamento • UniGenX Light" }, { name: "description", content: "Confira seu pedido e acompanhe a aprovação do pagamento no UniGenX Light." }, { property: "og:title", content: "Pagamento • UniGenX Light" }, { property: "og:description", content: "Confira seu pedido e acompanhe a aprovação do pagamento no UniGenX Light." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Checkout,
});

const brl = (n: number) => `R$ ${Number(n).toFixed(2).replace(".", ",")}`;

const statusLabel: Record<string, string> = {
  pending: "Aguardando pagamento",
  paid: "Pagamento aprovado",
  failed: "Pagamento recusado",
  expired: "Pedido expirado",
};

type Order = {
  id: string;
  status: string;
  type: string;
  price: number;
  provider: string;
  mac_preview?: string;
  downloadToken?: string | null;
  pixQrCodeBase64?: string | null;
  pixCopyPaste?: string | null;
  checkoutUrl?: string | null;
  reuseClosed?: boolean;
  reuseExpiresAt?: string | null;
};

function Checkout() {
  const { orderId } = Route.useParams();
  const nav = useNavigate();
  const [order, setOrder] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [left, setLeft] = useState<number | null>(null);

  // Contagem regressiva do link de reenvio: mesma validade dos links normais.
  useEffect(() => {
    const exp = order?.reuseExpiresAt;
    if (!exp) {
      setLeft(null);
      return;
    }
    const tick = () => setLeft(Math.max(0, Math.ceil((new Date(exp).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [order?.reuseExpiresAt]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/orders/${orderId}`);
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Pedido não encontrado");
        if (!alive) return;
        setOrder((prev) => {
          if (prev && prev.status !== d.status && d.status === "paid") toast.success("Pagamento aprovado ✅");
          return d;
        });
        setErr("");
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : "Erro ao consultar pedido");
      }
    };
    load();
    const t = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [orderId]);

  const token = order?.downloadToken;
  const [regenMethod, setRegenMethod] = useState<"pix" | "credit" | "debit">("pix");
  const [regenLoading, setRegenLoading] = useState(false);
  const noPayData = !!order && order.status === "pending" && !order.pixQrCodeBase64 && !order.pixCopyPaste && !order.checkoutUrl;
  const canRegen = !!order && !order.reuseClosed && (noPayData || order.status === "failed" || order.status === "expired");
  const regenerate = async () => {
    setRegenLoading(true);
    try {
      const r = await fetch(`/api/orders/${orderId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: regenMethod }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Falha ao gerar pagamento");
      const g = await fetch(`/api/orders/${orderId}`);
      if (g.ok) setOrder(await g.json());
      toast.success("Novo pagamento gerado ✅");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar pagamento");
    } finally {
      setRegenLoading(false);
    }
  };

  return (
    <div className="neon-bg min-h-screen px-4 py-6">
      <Toaster theme="dark" position="top-center" />
      <div className="mx-auto w-full max-w-[520px] space-y-4">
        <header className="glass p-5 text-center">
          <h1 className="text-2xl font-extrabold">
            <span className="text-white">Uni</span>
            <span style={{ color: "#00E5FF" }}>Gen</span>
            <span style={{ color: "#FF00FF" }}>X</span>
          </h1>
          <p className="mt-1 text-sm text-white/60">Acompanhamento do pedido</p>
        </header>

        {err && <p className="rounded-xl border border-red-500/40 p-3 text-center text-sm text-red-400">{err}</p>}

        {!order && !err && (
          <div className="glass p-5 text-center">
            <p className="animate-pulse text-white/70">Consultando pedido...</p>
          </div>
        )}

        {order && (
          <section className="glass space-y-3 p-5 text-center">
            <p className="text-xs uppercase tracking-widest text-white/60">Status</p>
            <p
              className="text-lg font-bold"
              style={{
                color:
                  order.status === "paid"
                    ? "#4ade80"
                    : order.status === "failed" || order.status === "expired"
                      ? "#f87171"
                      : "#00E5FF",
              }}
            >
              {statusLabel[order.status] ?? order.status}
            </p>
            {order.status === "pending" && (
              <p className="text-sm text-white/60">Atualizando a cada 3 segundos...</p>
            )}
            {order.status === "pending" && left !== null && !order.reuseClosed && (
              <p className="text-sm text-amber-300">
                Este link expira em {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
              </p>
            )}
            {order.status === "pending" && order.pixQrCodeBase64 && (
              <img
                alt="QR Code PIX"
                className="mx-auto h-44 w-44 rounded-lg bg-white p-2"
                src={`data:image/png;base64,${order.pixQrCodeBase64}`}
              />
            )}
            {order.status === "pending" && order.pixCopyPaste && (
              <button
                className="glass w-full py-2 text-sm"
                onClick={() => {
                  navigator.clipboard.writeText(order.pixCopyPaste!);
                  toast.success("Código PIX copiado");
                }}
              >
                📋 Copiar código PIX
              </button>
            )}
            {order.status === "pending" && order.checkoutUrl && (
              <a
                href={order.checkoutUrl}
                className="block rounded-2xl py-3 font-bold text-black"
                style={{ background: "#00E5FF" }}
              >
                💳 Pagar agora
              </a>
            )}
            {order.reuseClosed && order.status !== "paid" && (
              <p className="rounded-xl border border-red-500/40 p-3 text-sm text-red-400">Este link foi encerrado e não pode mais ser usado.</p>
            )}
            {canRegen && (
              <div className="space-y-2 rounded-xl border border-white/10 p-3">
                <p className="text-sm text-white/70">Os dados de pagamento expiraram ou não foram gerados.</p>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  {([["pix", "PIX"], ["credit", "Crédito"], ["debit", "Débito"]] as const).map(([id, label]) => (
                    <button
                      key={id}
                      className="glass py-2"
                      onClick={() => setRegenMethod(id)}
                      style={regenMethod === id ? { borderColor: "#00E5FF", color: "#00E5FF" } : undefined}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button className="neon-btn" disabled={regenLoading} onClick={regenerate} style={{ justifyContent: "center" }}>
                  {regenLoading ? "Gerando..." : "🔄 Gerar novo pagamento"}
                </button>
              </div>
            )}
            <div className="rounded-xl border border-white/10 p-3 text-left text-sm text-white/70">
              <p>Produto: {order.type === "master" ? ".config Master" : order.type === "zip" ? "ZIP completo" : order.type === "audio" ? "Áudio google.wav" : order.type === "xml" ? "Arquivo cache.config.xml" : order.type === "app" ? "Aplicativo" : "Arquivo .config"}</p>
              <p>Valor: {brl(order.price)}</p>
              <p>Provedor: {order.provider === "infinitypay" ? "Infinity Pay" : "Mercado Pago"}</p>
              <p className="font-mono">MAC: {order.mac_preview ?? "--"}:XX:XX:XX</p>
            </div>

            {order.status === "paid" && token && (
              <a
                href={`/download/${token}`}
                className="block rounded-2xl py-4 text-lg font-bold text-black"
                style={{ background: "#22c55e", boxShadow: "0 0 20px rgba(34,197,94,0.5)" }}
              >
                {order.type === "master" ? "📄 Baixar .config Master" : order.type === "zip" ? "📦 Baixar ZIP" : order.type === "audio" ? "🎵 Baixar google.wav" : order.type === "xml" ? "🗂️ Baixar cache.config.xml" : order.type === "app" ? "📱 Baixar aplicativo" : "📄 Baixar .config"}
              </a>
            )}
            {order.status === "paid" && !token && (
              <p className="text-sm text-amber-400">Link de download ainda sendo gerado...</p>
            )}

            <button className="glass w-full py-2 text-sm" onClick={() => nav({ to: "/" })}>
              ← Voltar ao gerador
            </button>
          </section>
        )}
        <div className="h-16" />
      </div>
    </div>
  );
}
