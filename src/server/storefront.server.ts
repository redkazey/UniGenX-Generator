import { makePromoBanner } from "@/lib/banner";
import type { BannerCoupon } from "@/lib/banner";
import { rest } from "./db.server";
import { getStockSummary } from "./stock.server";
import { getPublicAudioSummary } from "./audio-stock.server";
import { getAppInfo } from "./app.server";
const result = <T,>(data: T) => data;
const clampInt = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// Número estável por chave: só muda quando o bloco de tempo vira, então não pisca na tela.
const stableNumber = (key: string, min: number, max: number, bucketMs: number) => {
  if (max <= min) return min;
  const seed = `${key}:${Math.floor(Date.now() / bucketMs)}`;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const ratio = ((h >>> 0) % 1000) / 1000;
  return Math.round(min + ratio * (max - min));
};

const SOCIAL_PRODUCTS = ["config", "zip", "xml", "audio", "master", "audiostock", "app"] as const;


async function getBannerData(s: any) {
        try {
          const { rest } = await import("@/server/db.server");
          if (!s) return result({ banner: null, site: null, prices: null, products: { config: false, zip: false, xml: false, audio: false, manual: false }, store: { open: true, stockDisplay: 0 }, wholesale: { display: false, enabled: false, min: 10, percent: 30 }, socialProof: null });

          const prices = {
            config: Number(s.price_config) || null,
            zip: Number(s.price_zip) || null,
            audio: Number(s.price_audio) || Number(s.price_config) || null,
            xml: Number(s.price_xml) || Number(s.price_config) || null,
          };

          let popups: any[] = (Array.isArray(s.popups) ? s.popups : [])
            .slice(0, 6)
            .map((p: any, i: number) => ({
              id: String(p?.id ?? `p${i + 1}`),
              active: !!p?.active,
              title: String(p?.title ?? ""),
              text: String(p?.text ?? ""),
              button: String(p?.button ?? ""),
              link: String(p?.link ?? ""),
              frequency: p?.frequency === "always" ? "always" : "once",
            }))
            .filter((p: any) => p.active && (p.title || p.text));
          const support = { text: String(s.download_support_text ?? ""), active: s.download_support_active !== false };

          if (!popups.length && s.popup_active && (s.popup_title || s.popup_text)) {
            popups = [{ id: "legacy", active: true, title: s.popup_title || "", text: s.popup_text || "", button: s.popup_button || "", link: s.popup_link || "", frequency: "once" }];
          }

          const site = { heroText: s.hero_text_active === false ? "" : s.hero_text || "", heroTextActive: s.hero_text_active !== false, popups, support };

          let banner = null;
          try {
            if (s.banner_active) {
              const coupons = s.banner_coupon_code ? await rest<BannerCoupon[]>(`coupons?code=eq.${encodeURIComponent(s.banner_coupon_code)}&select=code,active,is_vip,discount_percent,uses,max_uses,expires_at&limit=1`) : [];
              banner = makePromoBanner(s, coupons[0]);
            }
          } catch {
            banner = null;
          }
          const ab = await rest<any[]>("audio_base?id=eq.1&select=id").catch(() => [] as any[]);
          const manual = s.manual_generation === true;
          const products = { config: s.enable_config !== false, zip: s.enable_zip !== false, xml: s.enable_xml !== false, audio: s.enable_audio === true && ab.length > 0, manual };
          const store = { open: s.store_open !== false, stockDisplay: Math.max(0, Math.round(Number(s.stock_display) || 0)) };
          const wholesale = { display: s.wholesale_display === true, enabled: s.wholesale_enabled === true, min: Math.min(999, Math.max(1, Math.round(Number(s.wholesale_min) || 10))), percent: Math.min(95, Math.max(0, Math.round(Number(s.wholesale_percent ?? 30)))) };

          // Prova social: aviso de pessoas querendo o mesmo produto e visitantes em tempo real.
          const spMode = s.social_proof_mode === "manual" || s.social_proof_mode === "off" ? s.social_proof_mode : "auto";
          const spMin = clampInt(s.social_proof_min, 2, 500, 9);
          const spMax = Math.max(spMin, clampInt(s.social_proof_max, 2, 500, 27));
          const spValue = clampInt(s.social_proof_value, spMin, spMax, spMin);
          const spEnabled = s.social_proof_enabled === true && spMode !== "off";
          const demand: Record<string, number> = {};
          if (spEnabled) {
            for (const key of SOCIAL_PRODUCTS) demand[key] = spMode === "manual" ? spValue : stableNumber(key, spMin, spMax, 180_000);
          }
          const vMode = s.visitors_mode === "real" || s.visitors_mode === "fake" ? s.visitors_mode : "off";
          const vMin = clampInt(s.visitors_min, 2, 5000, 18);
          const vMax = Math.max(vMin, clampInt(s.visitors_max, 2, 5000, 46));
          let visitorsCount: number | null = null;
          if (vMode === "fake") {
            visitorsCount = stableNumber("visitors", vMin, vMax, 45_000);
          } else if (vMode === "real") {
            const since = new Date(Date.now() - 90_000).toISOString();
            const online = await rest<any[]>(`site_presence?select=session_id&last_seen=gte.${encodeURIComponent(since)}&limit=500`).catch(() => [] as any[]);
            visitorsCount = Array.isArray(online) ? online.length : 0;
          }
          const socialProof = {
            enabled: spEnabled,
            mode: spMode,
            min: spMin,
            max: spMax,
            value: spValue,
            demand,
            text: "pessoas estão querendo comprar o mesmo produto que você neste momento",
            visitors: { mode: vMode, count: visitorsCount, min: vMin, max: vMax, text: "pessoas estão no site agora" },
          };

          return result({ banner, site, prices, products, store, wholesale, socialProof });
        } catch {
          return result({ banner: null, site: null, prices: null, products: { config: false, zip: false, xml: false, audio: false, manual: false }, store: { open: true, stockDisplay: 0 }, wholesale: { display: false, enabled: false, min: 10, percent: 30 }, socialProof: null });
        }
}

export async function getStorefrontData() {
  const rows = await rest<any[]>("settings?id=eq.1&select=*");
  const settings = rows[0];
  if (!settings) throw new Error("Não foi possível carregar a loja");
  const [home, stock, audioStock, appInfo] = await Promise.all([getBannerData(settings), getStockSummary(settings), getPublicAudioSummary(settings), getAppInfo(settings)]);
  const app = appInfo.active && appInfo.file ? { active: true, name: appInfo.displayName, price: appInfo.price, free: appInfo.price <= 0, size: appInfo.size } : null;
  const publicStock = { enabled: stock.enabled, available: stock.available, ready: stock.ready, price: stock.price, reopensAt: stock.reopensAt };
  return { ...home, stock: publicStock, audioStock, app, maxStockQuantity: Math.min(999, Math.max(1, Math.round(Number(settings.max_stock_quantity) || 2))) };
}
