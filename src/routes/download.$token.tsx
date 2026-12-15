import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Toaster, toast } from "sonner";

export const Route = createFileRoute("/download/$token")({
  head: () => ({ meta: [{ title: "Download • UniGenX Light" }, { name: "description", content: "Baixe os arquivos do seu pedido aprovado no UniGenX Light." }, { property: "og:title", content: "Download • UniGenX Light" }, { property: "og:description", content: "Baixe os arquivos do seu pedido aprovado no UniGenX Light." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Download,
});

const TG = "https://t.me/redkz";
const DEFAULT_SUPPORT =
  "Se não conseguir fazer o download, tire um print desta tela e envie ao suporte, reportando o problema ao administrador. Aguarde o retorno.";

function Download() {
  const { token } = Route.useParams();
  const [info, setInfo] = useState<null | { mac: string; mode: string; type: string; expiresAt: string }>(null);
  const [err, setErr] = useState("");
  const [support, setSupport] = useState<{ text: string; active: boolean }>({ text: DEFAULT_SUPPORT, active: true });

  useEffect(() => {
    fetch("/api/banner")
      .then((r) => r.json())
      .then((d) => {
        const s = d?.site?.support;
        if (s) setSupport({ text: String(s.text || "").trim() || DEFAULT_SUPPORT, active: s.active !== false });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch(`/api/generate/${token}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Erro");
        setInfo(d);
        toast.success("Pagamento aprovado ✅");
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Erro"));
  }, [token]);

  const isMaster = info?.mode === "master";

  return (
    <div className="neon-bg min-h-screen px-4 py-6">
      <Toaster theme="dark" position="top-center" />
      <div className="glass mx-auto w-full max-w-[520px] space-y-4 p-6 text-center">
        <h1 className="text-2xl font-extrabold" style={{ color: "#00E5FF" }}>
          Seu download
        </h1>
        {err && <p className="text-red-400">{err}</p>}
        {!info && !err && <p className="animate-pulse text-white/70">Validando...</p>}
        {info && (
          <>
            {info.type === "audiostock" ? (
              <>
                <p className="text-xs uppercase tracking-widest text-white/60">Alarms Master liberado</p>
              </>
            ) : info.type === "app" ? (
              <>
                <p className="text-xs uppercase tracking-widest text-white/60">Aplicativo liberado</p>
              </>
            ) : isMaster ? (
              <>
                <p className="text-xs uppercase tracking-widest text-white/60">Modo Master</p>
              </>
            ) : (
              <>
                <p className="text-xs uppercase tracking-widest text-white/60">MAC liberado</p>
                <p className="font-mono text-2xl font-bold" style={{ color: "#00E5FF" }}>
                  {info.mac}
                </p>
              </>
            )}
            <a
              href={`/api/download/${token}`}
              className="block rounded-2xl py-4 text-lg font-bold text-black"
              style={{ background: "#22c55e", boxShadow: "0 0 20px rgba(34,197,94,0.5)" }}
            >
              {info.type === "master" ? "📄 Baixar .config Master" : info.type === "zip" ? "📦 Baixar ZIP" : info.type === "audio" ? "🎵 Baixar google.wav" : info.type === "xml" ? "🗂️ Baixar cache.config.xml" : info.type === "app" ? "📱 Baixar aplicativo" : info.type === "audiostock" ? "🎵 Baixar Alarms Master" : "📄 Baixar .config"}
            </a>
            {info.type !== "app" && info.type !== "master" && info.type !== "audio" && info.type !== "audiostock" && (
              <a
                href={`/api/download/${token}?file=audio`}
                className="neon-btn"
                style={{ justifyContent: "center", alignItems: "center", textAlign: "center", flexDirection: "row" }}
              >
                🎵 Baixar google.wav
              </a>
            )}
            <p className="text-xs text-white/50">
              Link de uso único: expira após o primeiro download.
            </p>
          </>
        )}
        {support.active && (
          <div className="space-y-3 rounded-xl border border-white/10 p-4">
            <p className="whitespace-pre-line text-sm leading-6 text-slate-300">{support.text}</p>
            <a
              href={TG}
              target="_blank"
              rel="noreferrer"
              className="neon-btn"
              style={{ justifyContent: "center", alignItems: "center", textAlign: "center", flexDirection: "row" }}
            >
              💬 Falar com o suporte
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
