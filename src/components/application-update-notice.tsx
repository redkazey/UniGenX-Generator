import * as Dialog from "@radix-ui/react-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Download, BellRing } from "lucide-react";
import { toast } from "sonner";
import type { ApplicationUpdate } from "@/lib/application-update";

export function ApplicationUpdateNotice() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false); const [clicked, setClicked] = useState<string | null>(null);
  const { data } = useQuery({ queryKey: ["application-update"], queryFn: async () => {
    const r = await fetch("/api/application-update", { cache: "no-store" });
    if (!r.ok) throw new Error("Falha ao consultar atualização");
    return await r.json() as { update: ApplicationUpdate | null };
  }, staleTime: 0, refetchInterval: 10000, refetchOnWindowFocus: "always" });
  const update = data?.update;
  async function download() {
    if (!update || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/application-update", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: update.version }) });
      const result = await r.json(); if (!r.ok || !result.url) throw new Error(result.error ?? "Não foi possível baixar o APK");
      // URL temporária com Content-Disposition: o navegador baixa sem carregar o APK na memória da página.
      const link = document.createElement("a"); link.href = result.url; document.body.appendChild(link); link.click(); link.remove();
      setClicked(update.version); void client.invalidateQueries({ queryKey: ["application-update"] });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Falha ao baixar. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <Dialog.Root open={!!update && clicked !== update.version}>
    <Dialog.Portal><Dialog.Overlay className="update-overlay" /><Dialog.Content className="update-notice" onEscapeKeyDown={(e) => e.preventDefault()} onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
      <span className="update-notice-icon"><BellRing size={26} /></span><p className="update-notice-label">ATUALIZAÇÃO DISPONÍVEL</p><Dialog.Title className="update-notice-title">{update?.title}</Dialog.Title><Dialog.Description className="update-notice-message">{update?.message}</Dialog.Description>
      <p className="update-notice-file">{update?.fileName} • {((update?.size ?? 0) / 1048576).toFixed(2)} MB</p>
      <button type="button" className="neon-btn update-download" disabled={busy} onClick={() => void download()}><Download size={20} /><span>{busy ? "Preparando download…" : "Baixar atualização grátis"}</span></button>
      <p className="update-notice-help">Sem cobrança. Depois de baixar, abra o APK no Android para instalar a atualização.</p>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
