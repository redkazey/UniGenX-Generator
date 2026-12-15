import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload, Download, BellRing } from "lucide-react";
import { MAX_UPDATE_SIZE, updateSaveSchema, UPDATE_NOTICE_DRAFTS } from "@/lib/application-update";
import type { AdminApplicationUpdate } from "@/lib/application-update";

export function AdminApplicationUpdate() {
  const [info, setInfo] = useState<AdminApplicationUpdate | null>(null);
  const [title, setTitle] = useState("Novo Update"); const [message, setMessage] = useState<string>(UPDATE_NOTICE_DRAFTS[0].message); const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0); const [error, setError] = useState("");
  async function call(body?: unknown) {
    const token = localStorage.getItem("adm") ?? sessionStorage.getItem("adm") ?? "";
    const response = await fetch("/api/admin-update", { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Falha ao carregar atualização"); return data;
  }
  async function load() {
    try { const data: AdminApplicationUpdate = await call(); setInfo(data); setTitle(data.title); setMessage(data.message || UPDATE_NOTICE_DRAFTS[0].message); setActive(data.active); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Erro"); }
  }
  useEffect(() => { void load(); }, []);
  async function upload(file: File) {
    if (!file.name.toLowerCase().endsWith(".apk") || file.size < 4 || file.size > MAX_UPDATE_SIZE) { toast.error("Envie um APK de até 200 MB"); return; }
    setBusy(true); setProgress(0);
    try {
      const start = await call({ action: "upload", name: file.name, size: file.size });
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest(); xhr.open("PUT", start.signedUrl); xhr.setRequestHeader("Content-Type", "application/vnd.android.package-archive");
        xhr.upload.onprogress = (event) => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 95)); };
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Falha no envio do APK. Tente novamente."));
        xhr.onerror = () => reject(new Error("Conexão interrompida durante o envio")); xhr.send(file);
      });
      await call({ action: "finish", path: start.path, name: file.name, size: file.size });
      setProgress(100); await load(); toast.success("APK enviado. Confira o aviso e clique em Salvar atualização para publicá-lo.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro no envio"); } finally { setBusy(false); }
  }
  async function save(remove = false) {
    const body = remove ? { action: "remove" } : { action: "save", title, message, active };
    if (!remove && !updateSaveSchema.safeParse(body).success) { toast.error("Preencha o título da atualização"); return; }
    setBusy(true);
    try { await call(body); await load(); toast.success(remove ? "Aviso removido da tela inicial" : "Atualização salva"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Falha ao salvar"); } finally { setBusy(false); }
  }
  return <section className="glass admin-wide space-y-5 p-5" aria-label="Atualização da aplicação">
    <div><p className="admin-eyebrow">ATUALIZAÇÃO GRATUITA</p><h2 className="inline-flex items-center gap-2 font-bold"><BellRing size={20} />Atualização da aplicação</h2><p className="mt-2 text-sm text-muted-foreground">Envie o novo APK e publique um aviso. Ele só sai depois do clique no download gratuito ou quando você o remove aqui.</p></div>
    {error && <div role="alert" className="space-y-2"><p>{error}</p><button className="secondary-btn" onClick={() => void load()}>Tentar novamente</button></div>}
    <div className="rounded-xl border border-border p-4"><p className="mb-3 text-sm">{info?.file ? `${info.fileName} • ${(info.size / 1048576).toFixed(2)} MB` : "Nenhum APK de atualização enviado"}</p><label htmlFor="update-apk" className="admin-field-label inline-flex items-center gap-2"><Upload size={16} />Enviar APK de atualização (até 200 MB)</label><input id="update-apk" type="file" accept=".apk,application/vnd.android.package-archive" className="neon-input" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.currentTarget.value = ""; }} />{(busy || progress > 0) && <div className="mt-3 space-y-1"><progress aria-label="Envio da atualização" max={100} value={progress} className="w-full" /><p className="text-xs text-muted-foreground">{progress === 100 ? "APK enviado" : progress >= 95 ? "Conferindo APK" : "Enviando APK"} • {progress}%</p></div>}</div>
    <div className="space-y-2"><p className="admin-field-label">Modelos de aviso</p><div className="flex flex-wrap gap-2">{UPDATE_NOTICE_DRAFTS.map((draft) => <button type="button" key={draft.title} className="secondary-btn text-xs" disabled={busy} onClick={() => { setTitle(draft.title); setMessage(draft.message); }}>Usar: {draft.title}</button>)}</div><p className="text-xs text-muted-foreground">Textos sugeridos e editáveis. Só aparecem na home depois de salvar e ativar.</p></div>
    <label className="block space-y-2"><span className="admin-field-label">Título do aviso</span><input className="neon-input" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} /></label>
    <label className="block space-y-2"><span className="admin-field-label">Texto da atualização</span><textarea className="neon-input min-h-32" maxLength={1200} value={message} onChange={(e) => setMessage(e.target.value)} disabled={busy} /><span className="text-xs text-muted-foreground">{message.length}/1200 caracteres</span></label>
    <label className="admin-toggle"><div><strong>Mostrar aviso de atualização</strong><p>Sem botão de fechar; download gratuito, separado das vendas.</p></div><input type="checkbox" checked={active} disabled={busy || !info?.file} onChange={(e) => setActive(e.target.checked)} /></label>
    <div className="rounded-xl border border-border p-4 space-y-3"><p className="admin-eyebrow">PRÉVIA DO AVISO</p><h3 className="break-words text-lg font-bold">{title || "Novo Update"}</h3><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{message || "O texto que você escrever aparecerá aqui."}</p><span className="inline-flex items-center gap-2 text-sm text-primary"><Download size={16} />Baixar atualização grátis</span></div>
    <div className="grid gap-2 sm:grid-cols-2"><button type="button" className="neon-btn" disabled={busy || !info} onClick={() => void save()}>Salvar atualização</button><button type="button" className="secondary-btn" disabled={busy || !info?.active} onClick={() => void save(true)}>Remover aviso da tela inicial</button></div>
    <p className="text-xs leading-5 text-muted-foreground">Um novo APK cria uma nova atualização, que volta a aparecer para todos. Editar apenas o texto não a repete para quem já clicou. O site registra o clique, mas não confirma a instalação no Android.</p>
  </section>;
}
