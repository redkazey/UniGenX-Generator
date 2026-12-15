import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { adminDownload } from "@/lib/admin-download";

const token = () => localStorage.getItem("adm") ?? sessionStorage.getItem("adm") ?? "";
const call = async (body: unknown) => {
  const r = await fetch("/api/admin", { method: "POST", headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Erro");
  return d;
};
const toBase64 = (f: File) => new Promise<string>((res, rej) => { const rd = new FileReader(); rd.onload = () => { const s = String(rd.result); res(s.slice(s.indexOf(",") + 1)); }; rd.onerror = () => rej(new Error("Falha ao ler o arquivo")); rd.readAsDataURL(f); });
const send = (body: string, onProgress: (f: number) => void) => new Promise<void>((res, rej) => {
  const x = new XMLHttpRequest();
  x.open("POST", "/api/admin");
  x.setRequestHeader("Authorization", `Bearer ${token()}`);
  x.setRequestHeader("Content-Type", "application/json");
  x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
  x.onload = () => { if (x.status >= 200 && x.status < 300) res(); else { let m = "Erro ao enviar"; try { m = JSON.parse(x.responseText).error || m; } catch { /* ignore */ } rej(new Error(m)); } };
  x.onerror = () => rej(new Error("Falha de rede no envio"));
  x.send(body);
});
const fmt = (n: number) => Number(n || 0).toFixed(2).replace(".", ",");

export function AdminAudioStock() {
  const [s, setS] = useState<any>(null);
  const [price, setPrice] = useState("0,00");
  const [active, setActive] = useState(false);
  const [display, setDisplay] = useState("0");
  const [amount, setAmount] = useState("10");
  const [unit, setUnit] = useState<"min" | "seg">("min");
  const [progress, setProgress] = useState(0);
  const [sending, setSending] = useState("");
  const load = useCallback(async () => {
    try {
      const d = await call({ action: "audio-stock-list" });
      setS(d); setPrice(fmt(d.price)); setActive(!!d.enabled); setDisplay(String(d.display ?? 0));
      const sec = Number(d.seconds) || 600;
      if (sec % 60 === 0) { setUnit("min"); setAmount(String(sec / 60)); } else { setUnit("seg"); setAmount(String(sec)); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao carregar áudios"); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const upload = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;
        setSending(`Arquivo ${i + 1} de ${files.length}: ${file.name}`);
        const data = await toBase64(file);
        await send(JSON.stringify({ action: "audio-stock-upload", name: file.name, data }), (f) => setProgress(Math.round(((i + f) / files.length) * 100)));
        setProgress(Math.round(((i + 1) / files.length) * 100));
      }
      toast.success(files.length === 1 ? "Áudio enviado" : `${files.length} áudios enviados`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao enviar"); } finally { setProgress(0); setSending(""); load(); }
  };
  const run = async (body: unknown, ok: string) => { try { await call(body); toast.success(ok); load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); } };
  // Download interno do ADM: não marca o áudio como vendido nem entra nas métricas.
  const baixar = async (f: any) => {
    try {
      const name = await adminDownload("audiostock", f.id, f.file_name);
      toast.success(`Download iniciado: ${name}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao baixar"); }
  };
  const bulkAllow = async (allowed: boolean) => {
    const list = (s?.files ?? []).filter((f: any) => (f.reuse_allowed !== false) !== allowed);
    if (!list.length) { toast.success(allowed ? "Todos já estão com retorno permitido" : "Todos já estão com retorno bloqueado"); return; }
    try { for (const f of list) await call({ action: "audio-stock-reuse-allowed", id: f.id, allowed }); toast.success(allowed ? "Retorno permitido em todos" : "Retorno bloqueado em todos"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); }
    finally { load(); }
  };
  const save = () => run({ action: "audio-stock-save", active, price: Number(price.replace(",", ".")) || 0, display: Number(display) || 0, seconds: (Number(amount) || 10) * (unit === "min" ? 60 : 1) }, "Áudios atualizados");
  return (
    <section id="audios-venda" className="glass admin-wide space-y-3 p-5">
      <div><p className="admin-eyebrow">PRODUTO</p><h2 className="font-bold">Alarms Master</h2><p className="text-sm text-muted-foreground">Arquivos prontos, separados do google.wav gerado. Pedido não pago devolve o áudio ao estoque quando o tempo acaba.</p></div>
      {s && <p className="text-sm">Disponíveis: <strong>{s.ready}</strong> • Reservados: {s.reserved} • Vendidos: {s.sold}</p>}
      {s && <p className="text-xs text-muted-foreground">Voltaram ao estoque: <strong>{(s.files ?? []).filter((f: any) => Number(f.reuse_count) > 0).length}</strong> arquivos • <strong>{(s.files ?? []).reduce((sum: number, f: any) => sum + (Number(f.reuse_count) || 0), 0)}</strong> retornos no total.</p>}
      <label className="admin-toggle"><div><strong>Vender Alarms Master</strong><p>Botão na tela inicial, com Últimos lotes</p></div><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /></label>
      <label className="admin-field-label" htmlFor="as-price">Preço (R$)</label><input id="as-price" className="neon-input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
      <label className="admin-field-label" htmlFor="as-display">Estoque exibido (0 = mostrar o real)</label><input id="as-display" className="neon-input" inputMode="numeric" value={display} onChange={(e) => setDisplay(e.target.value.replace(/\D/g, ""))} />
      <label className="admin-field-label" htmlFor="as-time">Tempo de reaproveitamento (padrão 10 minutos)</label>
      <div className="grid grid-cols-2 gap-2"><input id="as-time" className="neon-input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /><select className="neon-input" value={unit} onChange={(e) => setUnit(e.target.value as "min" | "seg")}><option value="min">minutos</option><option value="seg">segundos</option></select></div>
      <button className="neon-btn" onClick={save}>Salvar configurações</button>
      <label className="neon-btn cursor-pointer" style={{ justifyContent: "center" }}>Selecionar áudios (quantos quiser)<input type="file" multiple accept=".wav,audio/wav,audio/*" className="hidden" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.currentTarget.value = ""; upload(l as unknown as FileList); }} /></label>
      {progress > 0 && <div className="space-y-1"><div className="h-2 w-full overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: "#00E5FF" }} /></div><p className="text-xs text-muted-foreground">{sending || "Enviando..."} • {progress}%</p></div>}
      {s?.files?.length > 0 && <div className="space-y-2"><button className="glass mr-2 px-3 py-1 text-xs" onClick={() => run({ action: "audio-stock-return", all: true }, "Vendidos com retorno permitido voltaram ao estoque")}>Devolver todos os vendidos permitidos</button><button className="glass mr-2 px-3 py-1 text-xs" onClick={() => bulkAllow(true)}>Permitir retorno de todos</button><button className="glass mr-2 px-3 py-1 text-xs" onClick={() => bulkAllow(false)}>Bloquear retorno de todos</button><button className="glass px-3 py-1 text-xs" onClick={() => { if (confirm("Deletar TODOS os áudios à venda?")) run({ action: "audio-stock-delete", all: true }, "Todos os áudios deletados"); }}>Deletar todos</button><div className="max-h-64 space-y-1 overflow-y-auto">{[...s.files].sort((a: any, b: any) => String(a.file_name).localeCompare(String(b.file_name), "pt-BR", { numeric: true })).map((f: any, i: number) => <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-2 text-xs"><div className="min-w-0"><span className="break-all">{i + 1}. {f.file_name} • {(Number(f.size) / 1048576).toFixed(2)} MB • {f.status === "ready" ? "disponível" : f.status === "reserved" ? "reservado" : "vendido"}</span><p className="text-muted-foreground">Voltou ao estoque: {Number(f.reuse_count) || 0} vez(es){f.returned_at ? ` • última vez em ${new Date(f.returned_at).toLocaleString("pt-BR")}` : ""}{f.sold_at ? ` • vendido em ${new Date(f.sold_at).toLocaleString("pt-BR")}` : ""}</p></div><label className="flex items-center gap-1"><input type="checkbox" aria-label={`Permitir retorno de ${f.file_name}`} checked={f.reuse_allowed !== false} onChange={(e) => run({ action: "audio-stock-reuse-allowed", id: f.id, allowed: e.target.checked }, e.target.checked ? "Retorno permitido" : "Retorno bloqueado")} />Permitir retorno</label>{f.status === "sold" && <button className="glass px-2 py-1" disabled={f.reuse_allowed === false} onClick={() => run({ action: "audio-stock-return", id: f.id }, "Áudio devolvido ao estoque")}>Devolver</button>}<button className="glass px-2 py-1" onClick={() => baixar(f)}>Baixar</button><button className="glass px-2 py-1" onClick={() => run({ action: "audio-stock-delete", id: f.id }, "Áudio deletado")}>Deletar</button></div>)}</div></div>}
    </section>
  );
}
