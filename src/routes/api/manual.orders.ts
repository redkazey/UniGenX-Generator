import { createFileRoute } from "@tanstack/react-router";
import crypto from "node:crypto";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/manual/orders")({
  server: { handlers: { POST: async ({ request }) => {
    try {
      const { rest } = await import("@/server/db.server");
      const { encrypt } = await import("@/server/crypto.server");
      const b: any = await request.json().catch(() => ({}));
      const links = await rest<any[]>(`manual_payment_links?code=eq.${encodeURIComponent(String(b.code ?? "").toUpperCase())}&select=*`);
      const link = links[0];
      if (!link || !link.active) return json({ error: "Link de pagamento inválido ou encerrado" }, 404);
      if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return json({ error: "Esta campanha expirou" }, 410);
      const mac = String(b.mac ?? "").toUpperCase();
      if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) return json({ error: "MAC inválido" }, 400);
      const serial = String(b.serial ?? "");
      if (serial && !/^\d{8}$/.test(serial)) return json({ error: "Serial inválido" }, 400);
      const [order] = await rest<any[]>("orders", { method: "POST", body: JSON.stringify({ mac_encrypted: encrypt(mac), mac_preview: mac.split(":").slice(0, 3).join(":"), type: link.type, price: link.price, provider: "manual", status: "pending", folder_name: String(b.folder ?? "CONFIG_UNIGENX").slice(0, 80), channel: String(b.channel ?? "SBTHD").slice(0, 40), user_id_custom: String(b.userId ?? "").slice(0, 80), serial: serial || null }) });
      const releaseCode = crypto.randomBytes(5).toString("hex").toUpperCase();
      let proofData: string | null = null; let proofName: string | null = null; let proofType: string | null = null;
      if (b.proofBase64 && b.proofFileName) {
        proofData = String(b.proofBase64); proofName = String(b.proofFileName).slice(0, 160); proofType = String(b.proofType || "application/octet-stream").slice(0, 100);
        if (proofData.length > 5_000_000) return json({ error: "O comprovante excede 5 MB" }, 413);
      }
      await rest("manual_payment_requests", { method: "POST", body: JSON.stringify({ link_id: link.id, order_id: order.id, release_code: releaseCode, proof_data: proofData, proof_file_name: proofName, proof_mime_type: proofType }) });
      return json({ ok: true, orderId: order.id, releaseCode, status: "pending" });
    } catch (e) { console.error(e); return json({ error: e instanceof Error ? e.message : "Erro ao solicitar liberação" }, 500); }
  } } },
});
