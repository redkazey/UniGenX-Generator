import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Toaster, toast } from "sonner";

export const Route = createFileRoute("/manual/$code")({
  head: () => ({ meta: [{ title: "Pagamento manual • UniGenX Light" }] }),
  component: ManualPayment,
});

function ManualPayment() {
  const { code } = Route.useParams();
  const [mac, setMac] = useState("");
  const [folder, setFolder] = useState("CONFIG_UNIGENX");
  const [channel, setChannel] = useState("");
  const [serial, setSerial] = useState("");
  const [userId, setUserId] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [result, setResult] = useState<null | { releaseCode: string; orderId: string }>(null);
  const [loading, setLoading] = useState(false);
  const formatMac = (value: string) => (value.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 12).match(/.{1,2}/g) || []).join(":");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true);
    try {
      const proofBase64 = proof ? await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] || ""); reader.onerror = reject; reader.readAsDataURL(proof); }) : "";
      const response = await fetch("/api/manual/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, mac, folder, channel, serial, userId, proofBase64, proofFileName: proof?.name, proofType: proof?.type }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao enviar solicitação");
      setResult(data); toast.success("Solicitação enviada ao administrador");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Erro"); } finally { setLoading(false); }
  };
  return <div className="neon-bg min-h-screen px-4 py-8"><Toaster theme="dark" /><div className="mx-auto max-w-[520px] space-y-4"><header className="glass p-5 text-center"><p className="eyebrow">PAGAMENTO MANUAL</p><h1 className="mt-2 text-2xl font-extrabold">Solicitar liberação</h1><p className="mt-2 text-sm text-slate-400">Envie os dados e o comprovante. O administrador liberar usando seu código único.</p></header>{result ? <section className="glass space-y-3 p-6 text-center"><p className="text-sm text-emerald-300">Solicitação # {result.orderId.slice(0, 8)}</p><p className="text-xs uppercase tracking-widest text-white/60">Código único para o administrador</p><p className="break-all rounded-xl bg-black/40 p-4 font-mono text-2xl font-black text-cyan-300">{result.releaseCode}</p><p className="text-xs text-slate-400">Guarde este código. Depois da liberação você poderá acompanhar o pedido.</p></section> : <form className="glass space-y-3 p-5" onSubmit={submit}><input className="neon-input font-mono uppercase" placeholder="MAC: 9C:00:D3:00:00:00" value={mac} onChange={(e) => setMac(formatMac(e.target.value))} required /><input className="neon-input" placeholder="Nome da pasta" value={folder} onChange={(e) => setFolder(e.target.value)} /><input className="neon-input" type="password" placeholder="Canal (mantido oculto)" value={channel} onChange={(e) => setChannel(e.target.value)} /><input className="neon-input" inputMode="numeric" placeholder="Serial (8 dígitos, opcional)" value={serial} onChange={(e) => setSerial(e.target.value.replace(/\D/g, "").slice(0, 8))} /><input className="neon-input" placeholder="user_id (opcional)" value={userId} onChange={(e) => setUserId(e.target.value)} /><label className="block rounded-xl border border-white/10 p-3 text-sm text-slate-300">Comprovante (PNG, JPG ou PDF até 5 MB)<input type="file" accept="image/*,application/pdf" className="mt-2 block w-full text-xs" onChange={(e) => setProof(e.target.files?.[0] || null)} /></label><button className="neon-btn" disabled={loading}>{loading ? "Enviando..." : "Solicitar liberação"}</button></form>}</div></div>;
}
