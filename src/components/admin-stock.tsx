import { useEffect, useState } from "react";
import { toast } from "sonner";
import { canReuseFile, validateConfigFile, type StockSummary } from "@/lib/stock";

type StockFile = { id: string; file_name: string; size: number; available: boolean; reuse_allowed: boolean; download_count: number; last_downloaded_at: string | null; reuse_count?: number; returned_at?: string | null };
const token = () => localStorage.getItem("adm") ?? sessionStorage.getItem("adm") ?? "";
const fmt = (n: number) => Number(n || 0).toFixed(2).replace(".", ",");
const parsePrice = (s: string) => Number(String(s).replace(",", ".")) || 0;

export function AdminStock({ summary, onChanged }: { summary: StockSummary; onChanged: () => void }) {
  const [files, setFiles] = useState<StockFile[]>([]);
  const [enabled, setEnabled] = useState(summary.enabled);
  const [price, setPrice] = useState(fmt(summary.price));
  const [display, setDisplay] = useState("0");
  const [amount, setAmount] = useState("10");
  const [unit, setUnit] = useState<"min" | "seg">("min");
  const [progress, setProgress] = useState(0);
  const [sending, setSending] = useState("");
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setEnabled(summary.enabled), [summary.enabled]);
  useEffect(() => setPrice(fmt(summary.price)), [summary.price]);
  const headers = () => ({ Authorization: `Bearer ${token()}` });
  const load = async (offset = 0) => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin-stock?offset=${offset}`, { headers: headers() });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setFiles((old) => offset ? [...old, ...data.files] : data.files); setMore(data.files.length === 40);
      const cfg = data.settings ?? {};
      setDisplay(String(Math.max(0, Math.round(Number(cfg.display) || 0))));
      const sec = Math.min(86400, Math.max(1, Math.round(Number(cfg.seconds) || 600)));
      if (sec % 60 === 0) { setUnit("min"); setAmount(String(sec / 60)); } else { setUnit("seg"); setAmount(String(sec)); }
    } catch (e) { setError(e instanceof Error ? e.message : "Erro ao carregar estoque"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [summary.available, summary.total, summary.downloads]);
  const send = (file: File, update: (fraction: number) => void) => new Promise<{ duplicate?: boolean }>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open("POST", "/api/admin-stock"); xhr.setRequestHeader("Authorization", headers().Authorization);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) update(event.loaded / event.total); };
    xhr.onload = () => { try { const data = JSON.parse(xhr.responseText); if (xhr.status >= 200 && xhr.status < 300) resolve(data); else reject(new Error(data.error || "Erro no envio")); } catch { reject(new Error("Resposta inválida no envio")); } };
    xhr.onerror = () => reject(new Error("Conexão interrompida")); xhr.timeout = 60000; xhr.ontimeout = () => reject(new Error("Tempo de envio excedido"));
    const form = new FormData(); form.append("file", file); xhr.send(form);
  });
  const upload = async (selected: File[]) => {
    if (!selected.length) return;
    try {
      for (let i = 0; i < selected.length; i++) {
        const file = selected[i];
        if (!file) continue;
        setSending(`Arquivo ${i + 1} de ${selected.length}: ${file.name}`);
        const invalid = validateConfigFile(file.name, file.size); if (invalid) throw new Error(invalid);
        await send(file, (f) => setProgress(Math.round(((i + f) / selected.length) * 100)));
        setProgress(Math.round(((i + 1) / selected.length) * 100));
      }
      toast.success(selected.length === 1 ? "Configuração enviada" : `${selected.length} configurações enviadas`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao enviar"); } finally { setProgress(0); setSending(""); onChanged(); void load(); }
  };
  const post = async (body: unknown) => { const r = await fetch("/api/admin-stock", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Erro"); return d; };
  const run = async (body: unknown, ok: string) => { try { await post(body); toast.success(ok); onChanged(); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } };
  const savePrice = async () => {
    try {
      const r = await fetch("/api/admin", { method: "POST", headers: { ...headers(), "Content-Type": "application/json" }, body: JSON.stringify({ action: "master-price-save", priceMaster: parsePrice(price) }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Não foi possível salvar o preço");
      toast.success("Preço da config Master salvo"); onChanged();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const saveSettings = async () => {
    const seconds = Math.min(86400, Math.max(1, Math.round((Number(amount) || 10) * (unit === "min" ? 60 : 1))));
    try {
      await post({ action: "display-save", value: Number(display) || 0 });
      await post({ action: "reuse-seconds-save", seconds });
      toast.success("Configurações salvas"); onChanged(); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const toggle = async (value: boolean) => {
    setEnabled(value);
    try { await post({ action: "enabled", enabled: value }); onChanged(); }
    catch (e) { setEnabled(summary.enabled); toast.error(e instanceof Error ? e.message : "Erro"); }
  };
  const bulkAllow = async (allowed: boolean) => {
    const list = files.filter((f) => f.reuse_allowed !== allowed);
    if (!list.length) { toast.success(allowed ? "Todos já estão com retorno permitido" : "Todos já estão com retorno bloqueado"); return; }
    try { for (const f of list) await post({ action: "reuse-allowed", id: f.id, allowed }); toast.success(allowed ? "Retorno permitido em todos" : "Retorno bloqueado em todos"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
    finally { onChanged(); await load(); }
  };
  const returnUsed = async () => {
    const list = files.filter((f) => !f.available && canReuseFile(summary.reuseMode, f.reuse_allowed, f.available));
    if (!list.length) { toast.success("Nenhum arquivo usado com retorno permitido"); return; }
    try { for (const f of list) await post({ action: "reuse", id: f.id }); toast.success(`${list.length} arquivos devolvidos ao estoque`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
    finally { onChanged(); await load(); }
  };
  const sorted = [...files].sort((a, b) => a.file_name.localeCompare(b.file_name, "pt-BR", { numeric: true }));
  const returnedFiles = files.filter((f) => Number(f.reuse_count ?? 0) > 0).length;
  const totalReturns = files.reduce((sum, f) => sum + (Number(f.reuse_count) || 0), 0);
  const reserved = Math.max(0, summary.available - summary.ready);
  return (
    <section id="estoque" className="glass admin-wide space-y-3 p-5">
      <div><p className="admin-eyebrow">PRODUTO</p><h2 className="font-bold">.Config Master</h2><p className="text-sm text-muted-foreground">Arquivos prontos, separados da .config gerada. O arquivo enviado é entregue sem alterações.</p></div>
      <p className="text-sm">Disponíveis: <strong>{summary.ready}</strong> • Reservados: {reserved} • Vendidos: {summary.used}</p>
      <p className="text-xs text-muted-foreground">Voltaram ao estoque: <strong>{returnedFiles}</strong> arquivos • <strong>{totalReturns}</strong> retornos no total.</p>
      <label className="admin-toggle"><div><strong>Vender .config Master</strong><p>Botão na tela inicial, com Últimos lotes</p></div><input type="checkbox" checked={enabled} onChange={(e) => toggle(e.target.checked)} /></label>
      <label className="admin-field-label" htmlFor="stock-price">Preço (R$)</label><input id="stock-price" className="neon-input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ""))} onBlur={() => setPrice(fmt(parsePrice(price)))} placeholder="0,00" />
      <label className="admin-field-label" htmlFor="stock-display">Estoque exibido (0 = mostrar o real)</label><input id="stock-display" className="neon-input" inputMode="numeric" value={display} onChange={(e) => setDisplay(e.target.value.replace(/\D/g, "").slice(0, 6))} />
      <label className="admin-field-label" htmlFor="stock-time">Tempo de reaproveitamento (padrão 10 minutos)</label>
      <div className="grid grid-cols-2 gap-2"><input id="stock-time" className="neon-input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /><select className="neon-input" value={unit} onChange={(e) => setUnit(e.target.value as "min" | "seg")}><option value="min">minutos</option><option value="seg">segundos</option></select></div>
      <label className="admin-field-label">Retorno dos arquivos ao estoque</label>
      <div className="flex flex-wrap gap-2">{([ ["off", "Nenhuma volta"], ["manual", "Escolher manualmente"], ["auto", "Automático após o tempo acima"] ] as const).map(([mode, label]) => <button type="button" key={mode} className="secondary-btn text-xs" aria-pressed={summary.reuseMode === mode} onClick={() => run({ action: "reuse-mode", mode }, "Retorno atualizado")}>{label}</button>)}</div>
      {summary.reopensAt && <p className="text-xs text-primary">Retorno previsto a partir de {new Date(summary.reopensAt).toLocaleTimeString("pt-BR")}. Selecione abaixo os arquivos autorizados.</p>}
      <div className="flex flex-wrap gap-2"><button className="neon-btn" onClick={savePrice}>Salvar preço</button><button className="neon-btn" onClick={saveSettings}>Salvar configurações</button></div>
      <label className="neon-btn cursor-pointer" style={{ justifyContent: "center" }}>Selecionar arquivos (quantos quiser)<input type="file" multiple accept=".config" className="hidden" onChange={(e) => { const l = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; void upload(l); }} /></label>
      {(progress > 0 || sending) && <div className="space-y-1"><div className="h-2 w-full overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: "#00E5FF" }} /></div><p className="text-xs text-muted-foreground">{sending || "Enviando..."} • {progress}%</p></div>}
      {files.length > 0 && <div className="space-y-2"><button className="glass mr-2 px-3 py-1 text-xs" onClick={returnUsed}>Devolver todos os vendidos permitidos</button><button className="glass mr-2 px-3 py-1 text-xs" onClick={() => bulkAllow(true)}>Permitir retorno de todos</button><button className="glass mr-2 px-3 py-1 text-xs" onClick={() => bulkAllow(false)}>Bloquear retorno de todos</button><button className="glass px-3 py-1 text-xs" onClick={() => { if (confirm("Deletar TODOS os arquivos do estoque?")) run({ action: "delete-all" }, "Todos os arquivos deletados"); }}>Deletar todos</button><div className="max-h-64 space-y-1 overflow-y-auto">{sorted.map((f, i) => <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-2 text-xs"><div className="min-w-0"><span className="break-all">{i + 1}. {f.file_name} • {(Number(f.size) / 1024).toFixed(1)} KB • {f.available ? "disponível" : "já utilizado"}</span><p className="text-muted-foreground">Voltou ao estoque: {Number(f.reuse_count) || 0} vez(es){f.returned_at ? ` • última vez em ${new Date(f.returned_at).toLocaleString("pt-BR")}` : ""}{f.last_downloaded_at ? ` • entregue em ${new Date(f.last_downloaded_at).toLocaleString("pt-BR")}` : ""} • {Number(f.download_count) || 0} vendas/downloads</p></div><label className="flex items-center gap-1"><input type="checkbox" aria-label={`Permitir retorno de ${f.file_name}`} checked={f.reuse_allowed} onChange={(e) => { const allowed = e.target.checked; setFiles((old) => old.map((item) => item.id === f.id ? { ...item, reuse_allowed: allowed } : item)); void post({ action: "reuse-allowed", id: f.id, allowed }).then(() => { onChanged(); }).catch((err) => toast.error(err instanceof Error ? err.message : "Erro")); }} />Permitir retorno</label>{!f.available && <button className="glass px-2 py-1" disabled={!canReuseFile(summary.reuseMode, f.reuse_allowed, f.available)} onClick={() => run({ action: "reuse", id: f.id }, "Arquivo devolvido ao estoque")}>Devolver</button>}<button className="glass px-2 py-1" onClick={() => { if (confirm(`Deletar ${f.file_name}?`)) run({ action: "delete", id: f.id }, "Arquivo deletado"); }}>Deletar</button></div>)}</div></div>}
      {error && <p role="alert" className="text-destructive">{error}<button className="secondary-btn ml-2" onClick={() => load()}>Tentar novamente</button></p>}
      {!files.length && !loading && !error && <p className="text-sm text-muted-foreground">Nenhum arquivo enviado ainda.</p>}
      {more && <button className="secondary-btn" disabled={loading} onClick={() => load(files.length)}>Carregar mais arquivos</button>}
    </section>
  );
}
