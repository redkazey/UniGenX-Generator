import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { adminDownload } from "@/lib/admin-download";

// Bloco do painel: loja aberta/fechada, estoque exibido aos clientes,
// ativar/desativar todos os produtos e gestão dos arquivos enviados.
const admToken = () => localStorage.getItem("adm") ?? sessionStorage.getItem("adm") ?? "";

export function AdminStore() {
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState(true);
  const [shown, setShown] = useState("");
  const [manualGen, setManualGen] = useState(false);
  const [audioPct, setAudioPct] = useState(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin", { headers: { Authorization: `Bearer ${admToken()}` } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Erro ao carregar");
      setData(d);
      setOpen(d.store?.open !== false);
      setShown(d.store?.stockDisplay > 0 ? String(d.store.stockDisplay) : "");
      setManualGen(d.manualGeneration === true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (body: unknown, ok: string) => {
    try {
      const r = await fetch("/api/admin", {
        method: "POST",
        headers: { Authorization: `Bearer ${admToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Erro");
      toast.success(ok);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  };

  // Download interno do ADM: não consome estoque nem entra nas métricas dos clientes.
  const download = async (kind: string, fallback: string) => {
    try {
      const name = await adminDownload(kind, undefined, fallback);
      toast.success(`Download iniciado: ${name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao baixar");
    }
  };

  // Envio do google_base.wav com barra de progresso real.
  const uploadAudio = (file?: File) => {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      const s = String(rd.result);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/admin");
      xhr.setRequestHeader("Authorization", `Bearer ${admToken()}`);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) setAudioPct(Math.max(1, Math.round((ev.loaded / ev.total) * 100)));
      };
      xhr.onload = () => {
        setAudioPct(0);
        if (xhr.status >= 200 && xhr.status < 300) {
          toast.success("Arquivo base enviado");
          load();
          return;
        }
        let msg = "Erro ao enviar o áudio";
        try {
          msg = JSON.parse(xhr.responseText).error || msg;
        } catch {
          /* resposta sem JSON */
        }
        toast.error(msg);
      };
      xhr.onerror = () => {
        setAudioPct(0);
        toast.error("Falha de conexão ao enviar o áudio");
      };
      setAudioPct(1);
      xhr.send(JSON.stringify({ action: "audio-upload", name: file.name, data: s.slice(s.indexOf(",") + 1) }));
    };
    rd.readAsDataURL(file);
  };

  if (!data) return null;
  const hasAudio = !!data.products?.audioFile;
  const hasApp = !!data.app?.file;

  return (
    <section id="loja" className="glass admin-wide space-y-4 p-5">
      <div>
        <p className="admin-eyebrow">LOJA</p>
        <h2 className="font-bold">Loja e arquivos</h2>
        <p className="text-sm text-muted-foreground">
          Abra ou feche a loja, defina o estoque mostrado aos clientes e gerencie os arquivos enviados.
        </p>
      </div>

      <label className="admin-toggle">
        <div>
          <strong>{open ? "Loja aberta" : "Loja fechada"}</strong>
          <p>{open ? "Clientes podem comprar normalmente" : "Compras bloqueadas na tela inicial e no checkout; o painel continua acessível"}</p>
        </div>
        <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="neon-btn" onClick={() => act({ action: "store-save", open }, open ? "Loja aberta" : "Loja fechada")}>
          Salvar loja
        </button>
      </div>

      <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
        <p className="text-sm font-semibold">Estoque exibido aos clientes</p>
        <p className="text-muted-foreground">
          Número que aparece nos botões de compra. Deixe vazio para mostrar o estoque real. O cliente continua baixando apenas os arquivos que existem de verdade.
        </p>
        <input
          className="neon-input"
          inputMode="numeric"
          placeholder="Vazio = estoque real"
          value={shown}
          onChange={(e) => setShown(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <button className="neon-btn" onClick={() => act({ action: "stock-display-save", value: Number(shown) || 0 }, "Estoque exibido atualizado")}>
          Salvar estoque exibido
        </button>
      </div>

      <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
        <p className="text-sm font-semibold">Geração manual</p>
        <p className="text-muted-foreground">
          Quando desligada, a tela inicial esconde o MAC manual, o sorteio, o serial manual e os campos de pasta, canal e user_id — fica só o Modo Master (geração automática).
        </p>
        <label className="admin-toggle">
          <div>
            <strong>{manualGen ? "Geração manual liberada" : "Geração manual bloqueada"}</strong>
            <p>{manualGen ? "Clientes podem informar MAC, serial, pasta, canal e user_id" : "Clientes veem apenas o Modo Master"}</p>
          </div>
          <input type="checkbox" checked={manualGen} onChange={(e) => setManualGen(e.target.checked)} />
        </label>
        <button className="neon-btn" onClick={() => act({ action: "manual-generation-save", enabled: manualGen }, manualGen ? "Geração manual liberada" : "Geração manual bloqueada")}>
          Salvar geração manual
        </button>
      </div>

      <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
        <p className="text-sm font-semibold">Todos os produtos</p>
        <p className="text-muted-foreground">Liga ou desliga de uma vez os botões de compra da tela inicial.</p>
        <div className="flex flex-wrap gap-2">
          <button
            className="secondary-btn"
            onClick={() => act({ action: "products-save", config: true, zip: true, xml: true, audio: hasAudio }, "Todos os produtos ativados")}
          >
            Ativar todos
          </button>
          <button
            className="secondary-btn"
            onClick={() => act({ action: "products-save", config: false, zip: false, xml: false, audio: false }, "Todos os produtos desativados")}
          >
            Desativar todos
          </button>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
        <p className="text-sm font-semibold">Arquivo base do áudio (google_base.wav)</p>
        <p className="text-muted-foreground">
          {hasAudio
            ? `Enviado: ${data.products?.audioName} (${(Number(data.products?.audioSize) / 1048576).toFixed(2)} MB)`
            : "Nenhum arquivo no servidor."}
        </p>
        <input
          type="file"
          accept=".wav,audio/wav"
          className="neon-input"
          onChange={(e) => {
            uploadAudio(e.currentTarget.files?.[0]);
            e.currentTarget.value = "";
          }}
        />
        {audioPct > 0 && (
          <div className="space-y-1">
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={audioPct}
            >
              <div className="h-full rounded-full transition-all" style={{ width: `${audioPct}%`, background: "#00E5FF" }} />
            </div>
            <p className="text-muted-foreground">Enviando áudio... {audioPct}%</p>
          </div>
        )}
        {hasAudio && (
          <div className="flex flex-wrap gap-2">
            <button className="glass px-3 py-1" onClick={() => download("audio", data.products?.audioName || "google_base.wav")}>
              ⬇️ Baixar google_base.wav
            </button>
            <button
              className="glass px-3 py-1"
              onClick={() => {
                if (confirm("Deletar o google_base.wav?")) act({ action: "audio-delete" }, "Arquivo base deletado");
              }}
            >
              Deletar google_base.wav
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
        <p className="text-sm font-semibold">Aplicativo (APK)</p>
        <p className="text-muted-foreground">
          {hasApp ? `Enviado: ${data.app?.name} (${(Number(data.app?.size) / 1048576).toFixed(2)} MB)` : "Nenhum aplicativo no servidor."}
        </p>
        {hasApp && (
          <div className="flex flex-wrap gap-2">
            <button className="glass px-3 py-1" onClick={() => download("app", data.app?.name || "app.apk")}>
              ⬇️ Baixar aplicativo
            </button>
            <button
              className="glass px-3 py-1"
              onClick={() => {
                if (confirm("Deletar o aplicativo?")) act({ action: "app-delete" }, "Aplicativo deletado");
              }}
            >
              Deletar aplicativo
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            className="glass px-3 py-1"
            onClick={() => {
              if (confirm("Deletar todos os arquivos enviados (google_base.wav e aplicativo)?"))
                act({ action: "files-delete-all" }, "Todos os arquivos foram deletados");
            }}
          >
            Deletar todos os arquivos enviados
          </button>
        </div>
      </div>
    </section>
  );
}
