import crypto from "node:crypto";
import { getSettings } from "./db.server";
import { getProviderConfig } from "./provider-config.server";

async function cred(name: string, envName: string): Promise<string | undefined> {
  try {
    const saved = (await getProviderConfig()) as unknown as Record<string, string | null>;
    const value = saved[name];
    if (value && value.trim()) return value.trim();
  } catch (error) {
    console.warn("Não foi possível ler as credenciais salvas; usando variáveis de ambiente.", error);
  }
  return process.env[envName]?.trim() || undefined;
}

export type Method = "pix" | "credit" | "debit";
export type PayStatus = "paid" | "failed" | "pending";

export interface OrderInput {
  id: string;
  price: number;
  type: "config" | "zip";
  method: Method;
  origin: string;
}

// Nome preservado para integração com o restante da aplicação.
export type Order = OrderInput;

export interface PaymentResult {
  paymentId: string;
  checkoutUrl?: string;
  pixQrCode?: string;
  pixCopyPaste?: string;
}

export interface PaymentProvider {
  createPayment(order: OrderInput): Promise<PaymentResult>;
  verifyWebhook(
    headers: Headers,
    body: any,
    url: URL,
  ): Promise<{ orderId: string; status: PayStatus } | null>;
  getStatus(paymentId: string): Promise<PayStatus>;
}

const title = (t: string) => (t === "zip" ? "UniGenX Light - ZIP completo" : "UniGenX Light - .config");

// ===================== MERCADO PAGO (REST) =====================
const MP = "https://api.mercadopago.com";
const mpStatus = (s: string): PayStatus =>
  s === "approved" ? "paid" : ["rejected", "cancelled", "refunded", "charged_back"].includes(s) ? "failed" : "pending";

async function mpFetch(path: string, init: RequestInit = {}) {
  const token = await cred("mercadopago_access_token", "MERCADOPAGO_ACCESS_TOKEN");
  if (!token) throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado");
  const res = await fetch(`${MP}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Mercado Pago: ${json?.message || res.status}`);
  return json;
}

export const MercadoPagoProvider: PaymentProvider = {
  async createPayment(o) {
    const notification_url = `${o.origin}/api/webhook/mercadopago`;
    if (o.method === "pix") {
      const p = await mpFetch("/v1/payments", {
        method: "POST",
        headers: { "X-Idempotency-Key": o.id },
        body: JSON.stringify({
          transaction_amount: o.price,
          description: title(o.type),
          payment_method_id: "pix",
          payer: { email: "cliente@unigenx.app" },
          external_reference: o.id,
          notification_url,
        }),
      });
      const td = p.point_of_interaction?.transaction_data ?? {};
      return {
        paymentId: String(p.id),
        pixQrCode: td.qr_code_base64,
        pixCopyPaste: td.qr_code,
      };
    }
    // Cartão: Checkout Pro (redirecionamento)
    const exclude =
      o.method === "credit"
        ? ["debit_card", "ticket", "bank_transfer", "atm"]
        : ["credit_card", "ticket", "bank_transfer", "atm"];
    const pref = await mpFetch("/checkout/preferences", {
      method: "POST",
      body: JSON.stringify({
        items: [{ title: title(o.type), quantity: 1, unit_price: o.price, currency_id: "BRL" }],
        external_reference: o.id,
        notification_url,
        back_urls: { success: o.origin, failure: o.origin, pending: o.origin },
        auto_return: "approved",
        payment_methods: { excluded_payment_types: exclude.map((id) => ({ id })) },
      }),
    });
    return { paymentId: String(pref.id), checkoutUrl: pref.init_point };
  },

  async verifyWebhook(headers, body, url) {
    const secret = await cred("mercadopago_webhook_secret", "MERCADOPAGO_WEBHOOK_SECRET");
    if (!secret) throw new Error("MERCADOPAGO_WEBHOOK_SECRET não configurado");
    const dataId = String(body?.data?.id ?? url.searchParams.get("data.id") ?? "");
    const sig = headers.get("x-signature") ?? "";
    const ts = /ts=([^,]+)/.exec(sig)?.[1];
    const v1 = /v1=([^,]+)/.exec(sig)?.[1];
    if (!dataId || !ts || !v1) throw new Error("assinatura ausente");
    const manifest = `id:${dataId.toLowerCase()};request-id:${headers.get("x-request-id") ?? ""};ts:${ts};`;
    const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(v1);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error("assinatura inválida");
    if ((body?.type ?? url.searchParams.get("type")) !== "payment") return null;
    // Confirma o status direto na API (nunca confia só no payload)
    const p = await mpFetch(`/v1/payments/${dataId}`);
    if (!p.external_reference) return null;
    return { orderId: String(p.external_reference), status: mpStatus(p.status) };
  },

  async getStatus(paymentId) {
    const p = await mpFetch(`/v1/payments/${paymentId}`);
    return mpStatus(p.status);
  },
};

// ===================== INFINITY PAY (REST, NÃO TESTADO) =====================
// Confirme endpoint e payload na documentação da InfinitePay antes de usar em produção.
export const InfinityPayProvider: PaymentProvider = {
  async createPayment(o) {
    const handle = await cred("infinitypay_handle", "INFINITYPAY_HANDLE");
    const apiKey = await cred("infinitypay_api_key", "INFINITYPAY_API_KEY");
    if (!handle) throw new Error("INFINITYPAY_HANDLE não configurado");
    if (!apiKey) throw new Error("INFINITYPAY_API_KEY não configurado");
    const res = await fetch("https://api.infinitepay.io/invoices/public/checkout/links", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        handle,
        order_nsu: o.id,
        items: [{ quantity: 1, price: Math.round(o.price * 100), description: title(o.type) }],
        redirect_url: o.origin,
        webhook_url: `${o.origin}/api/webhook/infinitypay`,
      }),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok || !json.url) throw new Error("Infinity Pay: falha ao criar cobrança");
    return { paymentId: String(json.id ?? json.invoice_id ?? o.id), checkoutUrl: json.url };
  },

  async verifyWebhook(headers, body) {
    const secret = await cred("infinitypay_webhook_secret", "INFINITYPAY_WEBHOOK_SECRET");
    if (!secret) throw new Error("INFINITYPAY_WEBHOOK_SECRET não configurado");
    const sig = headers.get("x-signature") ?? "";
    const expected = crypto.createHmac("sha256", secret).update(JSON.stringify(body)).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(sig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error("assinatura inválida");
    if (!body?.order_nsu) return null;
    return { orderId: String(body.order_nsu), status: body.paid_amount || body.status === "paid" ? "paid" : "pending" };
  },

  async getStatus(paymentId) {
    const apiKey = await cred("infinitypay_api_key", "INFINITYPAY_API_KEY");
    if (!apiKey) return "pending";
    const res = await fetch(`https://api.infinitepay.io/invoices/public/checkout/links/${encodeURIComponent(paymentId)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) return "pending";
    const status = String(json.status ?? json.state ?? "").toLowerCase();
    if (["paid", "approved", "completed", "complete"].includes(status) || Number(json.paid_amount) >= Number(json.amount)) {
      return "paid";
    }
    if (["cancelled", "canceled", "failed", "expired", "refunded"].includes(status)) return "failed";
    return "pending";
  },
};

// Ponto de troca: o provider vem de settings.payment_provider (alterado no admin).
export async function getProvider(): Promise<{ name: "mercadopago" | "infinitypay"; impl: PaymentProvider }> {
  const s = await getSettings();
  return s.payment_provider === "infinitypay"
    ? { name: "infinitypay", impl: InfinityPayProvider }
    : { name: "mercadopago", impl: MercadoPagoProvider };
}
