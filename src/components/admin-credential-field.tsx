import { useRef } from "react";
import { Copy, TextCursorInput } from "lucide-react";
import { toast } from "sonner";

export function AdminCredentialField({ name, label, value, saved, visible, onChange }: { name: string; label: string; value: string; saved: boolean; visible: boolean; onChange: (value: string) => void }) {
  const field = useRef<HTMLTextAreaElement | null>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast.success("Credencial copiada"); }
    catch { toast.error("Não foi possível copiar. Mostre a credencial e selecione o texto para copiar."); }
  };
  return <div className="credential-field">
    <div className="flex items-center justify-between gap-2"><label htmlFor={name} className="text-sm font-medium">{label}</label><span className="credential-status">{saved ? "Salva" : "Não salva"}</span></div>
    {visible ? <textarea id={name} ref={field} className="neon-input credential-value" rows={3} autoComplete="off" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Informe a credencial" /> : <input id={name} className="neon-input font-mono" type="password" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Informe a credencial" />}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary-btn inline-flex items-center gap-2 text-xs" disabled={!value} aria-label={`Copiar ${label}`} onClick={copy}><Copy size={14} />Copiar</button>
      {visible && <button type="button" className="secondary-btn inline-flex items-center gap-2 text-xs" disabled={!value} aria-label={`Selecionar ${label}`} onClick={() => { field.current?.focus(); field.current?.select(); }}><TextCursorInput size={14} />Selecionar tudo</button>}
    </div>
  </div>;
}