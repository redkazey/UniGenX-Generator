import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { storefrontQuery } from "@/lib/storefront";
import { ApplicationUpdateNotice } from "@/components/application-update-notice";
import { masterAvailable, stockMessage } from "@/lib/stock";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Toaster, toast } from "sonner";
import { PromoBanner } from "@/components/promo-banner";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(storefrontQuery()),
  pendingComponent: () => <div className="neon-bg min-h-screen p-6"><p role="status" className="glass mx-auto max-w-[520px] p-6 text-center">Carregando produtos e estoques…</p></div>,
  errorComponent: HomeLoadError,
  notFoundComponent: () => <div className="neon-bg min-h-screen p-6 text-center">Página não encontrada.</div>,
  head: () => ({
    meta: [
      { title: "UniGenX Light" },
      { name: "description", content: "Gerador de configurações IPTV UniGenX Light" },
      { property: "og:title", content: "UniGenX Light" },
      { property: "og:description", content: "Gerador de configurações IPTV UniGenX Light" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const PREFIXES = ["9C:00:D3:29:50", "9C:00:D3:29:4C", "9C:00:D3:93:7D"];
const ALL_MACS = PREFIXES.flatMap((prefix) =>
  Array.from({ length: 256 }, (_, index) =>
    `${prefix}:${index.toString(16).toUpperCase().padStart(2, "0")}`,
  ),
);

const MASKED_MAC = "9C:••:••:••:••:••";
const brl = (value: number) => `R$ ${Number(value).toFixed(2).replace(".", ",")}`;

type ProductButtonProps = {
  icon: string;
  label: string;
  value: string;
  tag?: ReactNode;
  disabled?: boolean;
  blue?: boolean;
  onClick: () => void;
};

function ProductButton({ icon, label, value, tag, disabled = false, blue = false, onClick }: ProductButtonProps) {
  return (
    <button
      type="button"
      className={`neon-btn product-btn${blue ? " neon-btn-blue" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="product-btn-icon" aria-hidden="true">{icon}</span>
      <span className="product-btn-copy">
        <span className="product-btn-name">{label}</span>
        {tag}
      </span>
      <strong className="product-btn-value">{value}</strong>
    </button>
  );
}

function formatManualMac(value: string) {
  const characters = value.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 12);
  return (characters.match(/.{1,2}/g) || []).join(":");
}

const TG = "https://t.me/redkz";

function Index() {
  const nav = useNavigate();
  const initialHome = Route.useLoaderData();
  const { data: home, isRefetchError, refetch } = useSuspenseQuery({ ...storefrontQuery(), initialData: initialHome });
  const [manualMac, setManualMac] = useState(false);
  const [manualSn, setManualSn] = useState(false);
  const [mac, setMac] = useState("");
  const [macSource, setMacSource] = useState<"none" | "manual" | "random">("none");
  const [sn, setSn] = useState("");
  const [folder, setFolder] = useState("CONFIG_UNIGENX");
  const [channel, setChannel] = useState("SBTHD");
  const [userId, setUserId] = useState("");
  const prices = home.prices ? { config: Number(home.prices.config), zip: Number(home.prices.zip), audio: Number(home.prices.audio), xml: Number(home.prices.xml) } : null;
  const products = home.products;
  const manualGen = products.manual;
  const store = home.store;
  const wholesaleDisplay = home.wholesale.display;
  const wholesaleCfg = home.wholesale;
  const app = home.app;
  const audioStock = home.audioStock;
  const stock = home.stock;
  const [order, setOrder] = useState<null | "config" | "zip" | "audio" | "xml" | "app" | "master" | "audiostock">(null);
  const [method, setMethod] = useState<"pix" | "credit" | "debit">("pix");
  const [loading, setLoading] = useState(false);
  const maxStockQty = home.maxStockQuantity;
  const socialProof = home.socialProof;
  const [liveVisitors, setLiveVisitors] = useState<number | null>(null);
  const [coupon, setCoupon] = useState("");
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminPw, setAdminPw] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [showAdminPw, setShowAdminPw] = useState(false);

  const tapCount = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const secretTap = () => {
    // Janela de 3 s contada a partir do primeiro toque: o contador não zera a cada toque.
    if (!tapTimer.current) {
      tapTimer.current = setTimeout(() => {
        tapCount.current = 0;
        tapTimer.current = null;
      }, 3000);
    }
    tapCount.current += 1;
    if (tapCount.current >= 5) {
      tapCount.current = 0;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      tapTimer.current = null;
      setAdminOpen(true);
    }
  };
  useEffect(() => () => {
    if (tapTimer.current) clearTimeout(tapTimer.current);
  }, []);

  const adminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPw) return;
    setAdminLoading(true);
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPw }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Falha no login");
      localStorage.setItem("adm", d.token);
      setAdminOpen(false);
      setAdminPw("");
      nav({ to: "/admin" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha no login");
    } finally {
      setAdminLoading(false);
    }
  };
  const [couponMsg, setCouponMsg] = useState("");
  const banner = home.banner;
  type HomePopup = { id: string; active: boolean; title: string; text: string; button: string; link: string; frequency: "once" | "always" };
  const site: null | { heroText: string; heroTextActive?: boolean; popups?: HomePopup[] } = home.site;
  const siteLoaded = true;
  const [popupQueue, setPopupQueue] = useState<HomePopup[]>([]);
  const popupKey = (p: HomePopup) => `popup:${p.id}|${p.title}|${p.text}|${p.button}|${p.link}`;
  useEffect(() => {
    const all = (site?.popups ?? []).filter((p) => p.active && (p.title || p.text));
    const queue = all.filter((p) => {
      if (p.frequency === "always") return true;
      try { return sessionStorage.getItem("popup-seen") !== popupKey(p); } catch { return true; }
    });
    setPopupQueue(queue);
  }, [site]);
  const popup = popupQueue[0] ?? null;
  const closePopup = () => {
    if (!popup) return;
    if (popup.frequency !== "always") { try { sessionStorage.setItem("popup-seen", popupKey(popup)); } catch { /* ignora */ } }
    setPopupQueue((queue) => queue.slice(1));
  };
  const [pay, setPay] = useState<null | {
    id: string;
    status: string;
    qr?: string;
    copy?: string;
    token?: string;
  }>(null);

  useEffect(() => {
    if (!pay || pay.status === "paid") return;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/orders/${pay.id}`);
        const data = await response.json();
        if (data.status && (data.status !== pay.status || (data.downloadToken && !pay.token))) {
          setPay((current) =>
            current
              ? { ...current, status: data.status, token: data.downloadToken ?? current.token }
              : current,
          );
          if (data.status === "paid") toast.success("Pagamento aprovado ✅");
        }
      } catch {
        // A próxima consulta tenta novamente.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [pay]);

  const applyCoupon = async () => {
    if (!order || !coupon.trim()) return;
    try {
      const r = await fetch("/api/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coupon, type: order }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Cupom inválido");
      setCouponMsg(d.vip ? "Cupom VIP: grátis ✅" : `Cupom aplicado: -${d.percent}% → ${brl(d.price)} ✅`);
    } catch (e) {
      setCouponMsg("");
      toast.error(e instanceof Error ? e.message : "Cupom inválido");
    }
  };

  const raffle = () => {
    const selected = ALL_MACS[Math.floor(Math.random() * ALL_MACS.length)];
    setMac(selected ?? "");
    setMacSource("random");
  };

  const parts = mac.split(":");
  const valid = parts.length === 6 && parts.every((part) => part.length === 2);
  // Só existe MAC quando o usuário sorteou ou digitou um. Sem MAC = modo Master (SN).
  const hasMac = mac.trim().length > 0;
  // Sem .config, ZIP nem cache.config.xml à venda, não existe modo MAC: some com os controles de MAC e serial.
  // Geração manual (MAC, sorteio, serial manual, pasta, canal e user_id) só aparece quando o admin libera no painel.
  const manualAllowed = manualGen === true && (!products || products.config || products.zip || products.xml !== false);
  const firstByte = valid ? parts[0] : "9C";
  const hiddenTail = "••:••:••:••:••";
  const customMac = macSource === "manual" && valid;

  const canBuyMaster = masterAvailable(stock);
  // O Modo Master só aparece quando há pelo menos um botão de geração ativo e disponível.
  const generationAvailable = !!products && (products.config === true || products.zip === true || products.xml !== false);
  const masterModeAvailable = generationAvailable || canBuyMaster === true;
  // Estoque mostrado ao cliente: o número definido no painel (falso) ou o estoque real.
  const shownStock = store.stockDisplay > 0 ? store.stockDisplay : stock?.available ?? 0;
  const stockLabel = stock || store.stockDisplay > 0 ? stockMessage(shownStock) : null;
  const stockTag = stockLabel ? (
    <small className="product-stock-tag rounded-full bg-black/75 px-2 py-0.5 font-bold uppercase text-amber-200">{stockLabel}</small>
  ) : null;
  // Selo de estoque do Alarms Master, no mesmo formato dos outros botões de compra.
  const audioStockLabel = audioStock ? stockMessage(audioStock.shown) : null;
  const audioStockTag = audioStockLabel ? (
    <small className="product-stock-tag rounded-full bg-black/75 px-2 py-0.5 font-bold uppercase text-amber-200">{audioStockLabel}</small>
  ) : null;
  const storeClosed = !store.open;
  const extra = { master: 0, xml: customMac ? 15 : 0, config: customMac ? 15 : 0, zip: customMac ? 25 : 0, audio: 0 };
  const [cart, setCart] = useState<Record<string, number>>({});
  const WHOLESALE_MIN = wholesaleCfg.min;
  const WHOLESALE_OFF = Math.min(0.95, Math.max(0, wholesaleCfg.percent) / 100);
  const wholesaleActive = wholesaleCfg.enabled && WHOLESALE_OFF > 0;
  const unitPrice = (t: string) => (t === "audiostock" ? audioStock?.price ?? 0 : t === "master" ? stock?.price ?? 0 : t === "app" ? app?.price ?? 0 : (prices?.[t as "config" | "zip" | "audio" | "xml"] ?? 0) + ((extra as Record<string, number>)[t] ?? 0));
  const productLabel = (t: string) => (t === "xml" ? "cache.config.xml" : t === "config" ? ".config" : t === "master" ? ".config Master" : t === "audiostock" ? "Alarms Master" : t === "audio" ? "google.wav" : t === "zip" ? "ZIP completo" : t === "app" ? app?.name || "Aplicativo" : t);
  // A quantidade exibida é sempre a do produto selecionado; não soma sobras de escolhas anteriores.
  const qty = Math.max(1, Number(order ? cart[order] ?? 1 : 1));
  const cartUnits = qty;
  // Batimento de presença: mantém a sessão viva e recebe de volta quantas pessoas estão no site agora.
  useEffect(() => {
    let id = "";
    try {
      id = sessionStorage.getItem("presence-id") ?? "";
      if (!id) { id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`; sessionStorage.setItem("presence-id", id); }
    } catch { id = `${Date.now().toString(36)}`; }
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: id }) })
        .then((r) => r.json())
        .then((d) => { if (typeof d?.count === "number") setLiveVisitors(d.count); })
        .catch(() => undefined);
    };
    beat();
    const timer = setInterval(beat, 30000);
    return () => clearInterval(timer);
  }, []);
  const visitorsMode = socialProof?.visitors?.mode ?? "off";
  // Texto do contador: o padrão antigo ("no site agora") foi trocado por "pessoas comprando agora".
  const visitorsText = (() => {
    const custom = String(socialProof?.visitors?.text ?? "").trim();
    if (!custom || /no site agora/i.test(custom)) return "pessoas comprando agora";
    return custom;
  })();
  const visitorsShown = visitorsMode === "real" ? liveVisitors ?? socialProof?.visitors?.count ?? 0 : visitorsMode === "fake" ? socialProof?.visitors?.count ?? null : null;
  const demandCount = order && socialProof?.enabled ? socialProof.demand?.[order] ?? null : null;
  const maxQty = order === "master" || order === "audiostock" || order === "app" ? maxStockQty : 999;
  const wholesale = wholesaleActive && cartUnits >= WHOLESALE_MIN;
  const subtotal = Math.round(unitPrice(order ?? "config") * qty * 100) / 100;
  const discount = wholesale ? Math.round(subtotal * WHOLESALE_OFF * 100) / 100 : 0;
  const total = Math.round((subtotal - discount) * 100) / 100;
  const setQty = (n: number) => { if (!order) return; const v = Math.min(maxQty, Math.max(1, Math.floor(n) || 1)); setCart((c) => ({ ...c, [order]: v })); };

  const buy = (type: "config" | "zip" | "audio" | "xml" | "app" | "master" | "audiostock") => {
    if (storeClosed) {
      toast.error("Loja fechada no momento.");
      return;
    }
    if (!prices) {
      toast.error("Carregando valores, aguarde um instante.");
      return;
    }
    if (type !== "app" && type !== "master" && type !== "audiostock" && hasMac && !valid) {
      toast.error("Defina um MAC válido antes de continuar.");
      return;
    }
    if (type !== "master" && manualSn && sn.length !== 8) {
      toast.error("O serial precisa ter 8 dígitos.");
      return;
    }
    setCart({ [type]: 1 });
    setCouponMsg("");
    setOrder(type);
  };

  const proceed = async () => {
    if (!order) return;
    setLoading(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mac: order === "app" || order === "master" || order === "audiostock" ? "" : mac,
          type: order,
          method,
          folder,
          channel,
          userId,
          serial: manualSn ? sn : "",
          macManual: customMac,
          quantity: qty,
          cartUnits,
          coupon: wholesale ? "" : coupon,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao criar pedido");
      if (data.status === "paid") {
        setPay({ id: data.id, status: "paid", token: data.downloadToken });
        toast.success("Cupom VIP aplicado ✅");
        return;
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setPay({
        id: data.id,
        status: data.status,
        qr: data.pixQrCodeBase64,
        copy: data.pixCopyPaste,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao processar pagamento");
    } finally {
      setLoading(false);
    }
  };

  const methods = [
    { id: "pix", label: "PIX" },
    { id: "credit", label: "Crédito" },
    { id: "debit", label: "Débito" },
  ] as const;

  return (
    <div className="neon-bg min-h-screen px-4 py-6">
      <Toaster theme="dark" position="top-center" />
      <ApplicationUpdateNotice />
      {isRefetchError && <div role="status" className="glass mx-auto mb-4 max-w-[520px] p-3 text-sm">Não foi possível atualizar o estoque. Exibindo a última consulta. <button type="button" className="secondary-btn" onClick={() => void refetch()}>Atualizar informações</button></div>}
      {storeClosed && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4">
          <div className="glass w-full max-w-[400px] space-y-3 p-6 text-center" style={{ background: "rgba(10,10,10,0.98)" }}>
            <p className="text-4xl">🔒</p>
            <h2 className="text-xl font-bold text-white">Loja fechada no momento</h2>
            <p className="text-sm leading-6 text-slate-300">
              As compras e os downloads estão suspensos pelo administrador. Nenhum conteúdo, inclusive os gratuitos, pode ser baixado agora.
            </p>
            <p className="text-xs text-slate-500">Volte mais tarde para continuar.</p>
          </div>
        </div>
      )}
      <div className="mx-auto w-full max-w-[520px] space-y-4">
        <header className="hero-glass relative overflow-hidden p-6 text-center">
          <div className="hero-orb hero-orb-one" />
          <div className="hero-orb hero-orb-two" />
          <div className="relative z-10">
            <span className="eyebrow">GERADOR SEGURO</span>
            <h1 className="mt-2 text-4xl font-black tracking-tight">
              <span className="text-white">Uni</span>
              <span className="text-blue-400">Gen</span>
              <span className="text-cyan-300">X</span>
              <span className="ml-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 align-middle text-xs font-semibold text-cyan-300">
                Light
              </span>
            </h1>
            {!siteLoaded && <div className="mx-auto mt-3 h-12 max-w-sm animate-pulse rounded-lg bg-white/10" />}
            {siteLoaded && (!site || site.heroTextActive !== false) && (
              <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-300">
                {site?.heroText || "Configure seu dispositivo com privacidade. O MAC completo só é liberado após a aprovação do pagamento."}
              </p>
            )}
          </div>
        </header>

        {banner && <PromoBanner banner={banner} />}

        {visitorsShown !== null && (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-xs text-slate-300">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "#4ade80" }} />
              <span><strong className="text-white">{visitorsShown}</strong> {visitorsText}</span>
            </span>
          </div>
        )}

        <section className="info-banner info-banner-blue">
          <span
            className="info-banner-icon select-none"
            style={{ touchAction: "manipulation", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
            onClick={secretTap}
            onContextMenu={(e) => e.preventDefault()}
          >
            🔐
          </span>
          <div>
            <p className="font-semibold text-white">Privacidade desde o início</p>
            <p className="text-xs leading-5 text-slate-400">
              Somente o início do MAC fica visível nos previews e nos MACs sorteados.
            </p>
          </div>
        </section>

        {(manualAllowed || masterModeAvailable) && (
        <section className="glass space-y-4 p-5">
          {manualAllowed && (
          <>
          <label className="flex items-center justify-between">
            <span>Definir MAC manualmente</span>
            <input
              type="checkbox"
              checked={manualMac}
              onChange={(event) => setManualMac(event.target.checked)}
              className="h-5 w-5"
            />
          </label>

          {manualMac ? (
            <div className="space-y-2">
              <input
                className="neon-input font-mono"
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="9C:00:D3:00:00:00"
                value={macSource === "manual" ? mac : MASKED_MAC}
                onFocus={(event) => {
                  if (macSource === "random") event.currentTarget.select();
                }}
                onChange={(event) => {
                  const formatted = formatManualMac(event.target.value);
                  setMac(formatted);
                  setMacSource("manual");
                }}
              />
              <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                <span>Prévia: {firstByte}:••:••:••:••:••</span>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    raffle();
                    toast.success("MAC sorteado e mantido oculto");
                  }}
                >
                  🎲 Sortear
                </button>
              </div>
              <p className="text-[11px] leading-4 text-slate-500">
                Digite 12 caracteres hexadecimais (6 bytes). As letras ficam maiúsculas e os dois pontos são inseridos automaticamente.
              </p>
            </div>
          ) : (
            <button className="glass w-full py-2 text-sm" onClick={raffle}>
              🎲 Gerar outro MAC aleatório
            </button>
          )}

          </>
          )}

          {masterModeAvailable && (
          <button
            type="button"
            className="glass w-full py-2 text-sm"
            aria-pressed={!hasMac}
            style={!hasMac ? { borderColor: "#00E5FF", color: "#00E5FF" } : undefined}
            onClick={() => {
              setMac("");
              setMacSource("none");
              setManualMac(false);
              toast.success("Modo Master ativado");
            }}
          >
            Master
          </button>
          )}

          {manualAllowed && (
          <>
          <label className="flex items-center justify-between">
            <span>Definir serial manualmente</span>
            <input
              type="checkbox"
              checked={manualSn}
              onChange={(event) => setManualSn(event.target.checked)}
              className="h-5 w-5"
            />
          </label>
          {manualSn && (
            <input
              className="neon-input"
              placeholder="Serial (8 dígitos)"
              inputMode="numeric"
              value={sn}
              onChange={(event) => setSn(event.target.value.replace(/\D/g, "").slice(0, 8))}
            />
          )}

          </>
          )}

          {manualAllowed && (
          <div className="space-y-2">
            <input
              className="neon-input"
              placeholder="Nome da pasta"
              value={folder}
              onChange={(event) => setFolder(event.target.value.replace(/[\\/:*?"<>|]/g, "_"))}
            />
            <input
              className="neon-input"
              type="password"
              autoComplete="off"
              placeholder="Canal — mantido oculto"
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
            />
            <input
              className="neon-input"
              placeholder="user_id fixo (opcional)"
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
            />
          </div>
          )}
        </section>
        )}

        <section className={hasMac || masterModeAvailable ? "glass p-5 text-center" : "hidden"}>
          <p className="mb-2 text-xs uppercase tracking-widest text-white/60">{hasMac ? "Preview do MAC" : masterModeAvailable ? "Modo Master" : "Geração indisponível"}</p>
          {hasMac ? (
            <div className="inline-flex items-center justify-center gap-2 font-mono text-2xl font-bold">
              <span style={{ color: "#00E5FF" }}>{firstByte}</span>
              <span>:</span>
              <span className="pointer-events-none select-none text-slate-500">{hiddenTail}</span>
              <span className="animate-pulse text-xl" aria-label="MAC completo oculto">🔒</span>
            </div>
          ) : masterModeAvailable ? (
            <p className="font-mono text-xl font-bold" style={{ color: "#00E5FF" }}>
              Geração automática
            </p>
          ) : (
            <p className="text-sm text-slate-400">Geração automática indisponível no momento</p>
          )}
          <p className="mt-2 text-sm text-white/60">{hasMac ? "Desbloqueie pagando" : "Nenhum MAC informado"}</p>
        </section>

        <section className="download-panel glass p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="eyebrow">ESCOLHA O PACOTE</p>
              <h2 className="mt-1 text-lg font-bold text-white">Seu download</h2>
            </div>
            <span className="secure-chip">● PROTEGIDO</span>
          </div>
          {storeClosed && (
            <div className="glass mb-3 py-3 text-center text-sm text-amber-300">
              Loja fechada no momento — compras suspensas.
            </div>
          )}
          <div className="flex flex-col gap-4">
            {products && (
              <ProductButton
                icon="🗂️"
                label="Baixar cache.config.xml"
                value={products.xml !== false ? (prices ? brl(prices.xml + extra.xml) : "…") : "Sem Estoque"}
                tag={products.xml !== false ? stockTag : undefined}
                disabled={storeClosed || products.xml === false}
                onClick={() => buy("xml")}
              />
            )}
            {products && (
              <ProductButton
                icon="📄"
                label="Baixar apenas .config"
                value={products.config ? (prices ? brl(prices.config + extra.config) : "…") : "Sem Estoque"}
                tag={products.config ? stockTag : undefined}
                disabled={storeClosed || !products.config}
                onClick={() => buy("config")}
              />
            )}
            {stock?.enabled && canBuyMaster && (
              <ProductButton
                icon="📄"
                label="Baixar .config Master"
                value={stock.price > 0 ? brl(stock.price) : "Preço não definido"}
                tag={stockTag}
                disabled={storeClosed}
                onClick={() => buy("master")}
              />
            )}
            {audioStock?.enabled && audioStock.price > 0 && (
              <ProductButton
                icon="🎵"
                label="Baixar Alarms Master"
                value={brl(audioStock.price)}
                tag={audioStockTag}
                disabled={storeClosed}
                onClick={() => buy("audiostock")}
              />
            )}
            {products && (
              <ProductButton
                icon="🎵"
                label="Baixar google.wav"
                value={products.audio ? (prices ? brl(prices.audio) : "…") : "Sem Estoque"}
                tag={products.audio ? stockTag : undefined}
                disabled={storeClosed || !products.audio}
                onClick={() => buy("audio")}
              />
            )}
            {products && (
              <ProductButton
                icon="📦"
                label="Baixar ZIP completo"
                value={products.zip ? (prices ? brl(prices.zip + extra.zip) : "…") : "Sem Estoque"}
                tag={products.zip ? stockTag : undefined}
                disabled={storeClosed || !products.zip}
                blue
                onClick={() => buy("zip")}
              />
            )}
            {app && app.active && (app.free ? (
              <a className="neon-btn" href="/api/app?download=1">
                <span>📱 Baixar {app.name}</span>
                <strong>Grátis</strong>
              </a>
            ) : (
              <button className="neon-btn" disabled={storeClosed} onClick={() => buy("app")}>
                <span>📱 Baixar {app.name}</span>
                <strong>{brl(app.price)}</strong>
              </button>
            ))}
          </div>
          {!products && !siteLoaded && (
            <div className="mt-4 flex flex-col gap-3">
              <div className="glass py-3 text-center text-sm text-slate-400" aria-busy="true">🗂️ cache.config.xml — Carregando…</div>
              <div className="glass py-3 text-center text-sm text-slate-400">📄 .config — Carregando…</div>
              <div className="glass py-3 text-center text-sm text-slate-400">🎵 google.wav — Carregando…</div>
              <div className="glass py-3 text-center text-sm text-slate-400">📦 ZIP completo — Carregando…</div>
            </div>
          )}
          {wholesaleDisplay && wholesaleActive && (
          <div className="mt-3 space-y-1 rounded-xl border border-white/10 p-3 text-left text-xs text-slate-300">
            <p className="font-semibold text-white">Atacado: {wholesaleCfg.percent}% de desconto a partir de {WHOLESALE_MIN} unidades</p>
            {(["xml", "config", "master", "audiostock", "audio", "zip", "app"] as const)
              .filter((t) => unitPrice(t) > 0)
              .map((t) => (
                <p key={t}>
                  {productLabel(t)}: <span className="line-through text-white/50">{brl(unitPrice(t))}</span>{" "}
                  <strong className="text-emerald-300">{brl(Math.round(unitPrice(t) * (1 - WHOLESALE_OFF) * 100) / 100)}</strong>{" "}
                  <span className="text-slate-400">no atacado (a partir de {WHOLESALE_MIN} unidades)</span>
                </p>
              ))}
          </div>
          )}
          <p className="mt-3 text-center text-xs text-slate-500">
            .config + .properties + cache.config.xml + .info
          </p>
        </section>

        <section className="info-banner info-banner-dark">
          <span className="info-banner-icon">⚡</span>
          <div>
            <p className="font-semibold text-white">Liberação imediata</p>
            <p className="text-xs leading-5 text-slate-400">
              Após a aprovação do pagamento, o download é liberado na hora.
            </p>
          </div>
        </section>

        <footer className="flex flex-col items-center gap-2 py-4 text-center text-xs text-slate-500">
          <span>UniGenX Light · Pagamento seguro</span>
        </footer>
        <div className="h-20" />
      </div>

      <a
        href={TG}
        target="_blank"
        rel="noreferrer"
        className="telegram-float"
        aria-label="Falar no Telegram"
        title="Falar no Telegram"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
          <path d="M9.04 15.47l-.38 5.3c.54 0 .78-.23 1.06-.5l2.55-2.44 5.29 3.87c.97.54 1.66.26 1.92-.9l3.48-16.3c.31-1.43-.52-1.99-1.46-1.64L1.07 10.7c-1.4.54-1.38 1.32-.24 1.67l5.24 1.63L18.2 6.3c.57-.38 1.1-.17.67.21z" />
        </svg>
      </a>

      {popup && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/70 p-4">
          <div className="glass w-full max-w-[400px] space-y-3 p-5 text-center" style={{ background: "rgba(10,10,10,0.95)" }}>
            {popup.title && <h2 className="text-lg font-bold">{popup.title}</h2>}
            {popup.text && <p className="whitespace-pre-line text-sm text-slate-300">{popup.text}</p>}
            {popup.button && popup.link && (
              <a href={popup.link} target="_blank" rel="noopener noreferrer" className="neon-btn" style={{ justifyContent: "center" }} onClick={closePopup}>{popup.button}</a>
            )}
            <button type="button" className="glass w-full py-2 text-sm" onClick={closePopup}>{popup.button && !popup.link ? popup.button : "Fechar"}</button>
          </div>
        </div>
      )}

      {adminOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={adminLogin}
            className="glass w-full max-w-[380px] space-y-3 p-5"
            style={{ background: "rgba(10,10,10,0.95)" }}
          >
            <h2 className="text-lg font-bold">Acesso restrito</h2>
            <div className="relative">
              <input
                type={showAdminPw ? "text" : "password"}
                autoFocus
                autoComplete="current-password"
                className="neon-input pr-20"
                placeholder="Senha"
                value={adminPw}
                onChange={(e) => setAdminPw(e.target.value)}
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs text-slate-300 hover:text-white"
                onClick={() => setShowAdminPw((value) => !value)}
                aria-label={showAdminPw ? "Ocultar senha" : "Mostrar senha"}
              >
                {showAdminPw ? "Ocultar" : "Mostrar"}
              </button>
            </div>
            <button
              className="neon-btn"
              disabled={adminLoading || !adminPw}
              style={{
                justifyContent: "center",
                alignItems: "center",
                flexDirection: "row",
                textAlign: "center",
                padding: "0.8rem 0.95rem",
                border: "1px solid transparent",
                borderRadius: "9px",
                fontSize: "1rem",
                lineHeight: "1.5rem",
              }}
            >
              {adminLoading ? "Entrando..." : "Entrar"}
            </button>
            <button
              type="button"
              className="glass w-full py-2 text-sm"
              onClick={() => {
                setAdminOpen(false);
                setAdminPw("");
              }}
            >
              Cancelar
            </button>
          </form>
        </div>
      )}

      {order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            className="glass w-full max-w-[420px] space-y-3 p-5"
            style={{ background: "rgba(10,10,10,0.95)" }}
          >
            <h2 className="text-lg font-bold">Resumo do pedido</h2>
            <div className="space-y-2 rounded-xl border border-white/10 p-3 text-left text-sm text-white/80">
              <div className="flex items-center justify-between gap-2">
                <span>Quantidade</span>
                <div className="flex items-center gap-2">
                  <button type="button" className="glass px-3 py-1" disabled={!!pay || qty <= 1} onClick={() => setQty(qty - 1)} aria-label="Diminuir quantidade">−</button>
                  <input className="neon-input w-20 text-center" inputMode="numeric" value={qty} disabled={!!pay} onChange={(e) => setQty(Number(e.target.value.replace(/\D/g, "")) || 1)} aria-label="Quantidade" />
                  <button type="button" className="glass px-3 py-1" disabled={!!pay || qty >= maxQty} onClick={() => setQty(qty + 1)} aria-label="Aumentar quantidade">+</button>
                </div>
              </div>
              <p className="text-xs text-slate-400">Limite de {maxQty} {maxQty === 1 ? "unidade" : "unidades"} por compra.</p>
              {wholesaleDisplay && wholesaleActive && (<p className="text-xs text-slate-400">Unidades no carrinho: <strong>{qty}</strong>{wholesale ? " • atacado aplicado" : ` • faltam ${Math.max(0, WHOLESALE_MIN - cartUnits)} para o atacado`}</p>)}
              <p>Subtotal: {wholesale ? <span className="line-through text-white/50">{brl(subtotal)}</span> : brl(subtotal)}</p>
              {wholesale && wholesaleDisplay && <p className="text-emerald-300">Desconto de atacado ({wholesaleCfg.percent}%): −{brl(discount)}</p>}
              <p className="text-base font-bold text-white">Total: {brl(total)}</p>
              {wholesale && wholesaleDisplay && <p className="text-xs text-amber-300">No atacado (a partir de {WHOLESALE_MIN} unidades) o cupom fica indisponível.</p>}
            </div>
            <p className="text-sm text-white/70">
              {order === "audiostock" ? "Alarms Master" : order === "master" ? ".config Master" : order === "app" ? `Aplicativo ${app?.name ?? ""}`.trim() : order === "xml" ? "Arquivo cache.config.xml" : order === "config" ? "Arquivo .config" : order === "audio" ? "Áudio google.wav" : "ZIP completo"} — {brl(order === "audiostock" ? audioStock?.price ?? 0 : order === "master" ? stock?.price ?? 0 : order === "app" ? app?.price ?? 0 : (prices?.[order] ?? 0) + extra[order])}{order !== "app" && order !== "master" && order !== "audiostock" && customMac ? " (MAC personalizado)" : ""}
            </p>
            {demandCount !== null && demandCount > 0 && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-left text-xs leading-5 text-amber-200">
                <span className="mt-1 inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-400" />
                <span><strong>{demandCount}</strong> {socialProof?.text ?? "pessoas estão querendo comprar o mesmo produto que você neste momento"}</span>
              </p>
            )}
            <div className="rounded-xl border border-white/10 p-3 text-xs text-white/70">
              {manualAllowed && (
                <>
                  <p>Pasta: {folder || "CONFIG"}</p>
                  <p>Canal: ●●●● (oculto)</p>
                  <p>Serial: {manualSn ? "••••••••" : "(gerado automaticamente)"}</p>
                  <p>user_id: {userId ? "••••••" : "(vazio)"}</p>
                </>
              )}
              <p className="font-mono">{hasMac ? `MAC: ${firstByte}:••:••:••:••:••` : "Modo: Master"}</p>
            </div>
            {pay && pay.status === "paid" && (
              <div className="rounded-xl border border-green-500/40 p-3 text-center text-green-400">
                Pagamento aprovado ✅
                {pay.token && (
                  <a
                    href={`/download/${pay.token}`}
                    className="mt-3 block rounded-2xl py-3 font-bold text-black"
                    style={{ background: "#22c55e" }}
                  >
                    Abrir download
                  </a>
                )}
              </div>
            )}
            {pay && pay.status === "pending" && (
              <div className="space-y-2 text-center">
                <p className="text-sm text-white/70">Aguardando pagamento...</p>
                {pay.qr && (
                  <img
                    alt="QR Code PIX"
                    className="mx-auto h-44 w-44 rounded-lg bg-white p-2"
                    src={`data:image/png;base64,${pay.qr}`}
                  />
                )}
                {pay.copy && (
                  <button
                    className="glass w-full py-2 text-sm"
                    onClick={() => {
                      navigator.clipboard.writeText(pay.copy!);
                      toast.success("Código PIX copiado");
                    }}
                  >
                    📋 Copiar código PIX
                  </button>
                )}
              </div>
            )}
            {wholesale ? (
              <p className="text-center text-xs text-amber-300">No atacado (a partir de {WHOLESALE_MIN} unidades) não é possível usar cupom.</p>
            ) : (
              <>
                <input
                  className="neon-input uppercase"
                  placeholder="Cupom (opcional)"
                  value={coupon}
                  disabled={!!pay}
                  onChange={(event) => setCoupon(event.target.value.toUpperCase())}
                />
                <button className="glass w-full py-2 text-sm" disabled={!!pay || !coupon.trim()} onClick={applyCoupon}>Aplicar cupom</button>
              </>
            )}
            {couponMsg && <p className="text-center text-xs text-green-400">{couponMsg}</p>}
            <div className="grid grid-cols-3 gap-2 text-sm">
              {methods.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setMethod(item.id)}
                  className="glass py-2 text-center"
                  style={method === item.id ? { borderColor: "#00E5FF", color: "#00E5FF" } : undefined}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button className="neon-btn" style={{ justifyContent: "center", alignItems: "center", textAlign: "center", flexDirection: "row" }} disabled={loading || !!pay} onClick={proceed}>
              {loading
                ? "Processando..."
                : `Continuar com ${methods.find((item) => item.id === method)?.label}`}
            </button>
            {pay && (
              <button
                className="glass w-full py-2 text-sm"
                onClick={() => nav({ to: "/checkout/$orderId", params: { orderId: pay.id } })}
              >
                Acompanhar pedido
              </button>
            )}
            <button
              className="glass w-full py-2"
              onClick={() => {
                setOrder(null);
                setPay(null);
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function HomeLoadError() {
  const router = useRouter();
  return <div className="neon-bg min-h-screen p-6"><div className="glass mx-auto max-w-[520px] space-y-4 p-6 text-center"><h1 className="text-xl font-bold">Não foi possível carregar a loja</h1><p>Confira sua conexão e tente novamente. Nenhuma compra foi iniciada.</p><button type="button" className="neon-btn" onClick={() => void router.invalidate()}>Tentar novamente</button></div></div>;
}
