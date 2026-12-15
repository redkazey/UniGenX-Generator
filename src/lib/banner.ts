export type PromoBannerData = { text: string; link: string; scrolling: boolean; fontSize: number; speed: number };
export type BannerSettings = { banner_text?: string; banner_link?: string; banner_active?: boolean; banner_scrolling?: boolean; banner_coupon_code?: string; banner_font_size?: number; banner_speed?: number };
export type BannerCoupon = { code: string; active: boolean; is_vip: boolean; discount_percent: number; uses: number; max_uses: number | null; expires_at: string | null };

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
};

export function canPromoteCoupon(coupon: BannerCoupon, now = Date.now()) {
  return coupon.active && !coupon.is_vip && coupon.discount_percent > 0 &&
    (coupon.max_uses === null || coupon.uses < coupon.max_uses) &&
    (!coupon.expires_at || new Date(coupon.expires_at).getTime() > now);
}

export function makePromoBanner(settings: BannerSettings, coupon?: BannerCoupon, now = Date.now()): PromoBannerData | null {
  if (!settings.banner_active) return null;
  const code = settings.banner_coupon_code?.trim().toUpperCase() ?? "";
  // A propaganda de cupom acaba junto com o cupom: se o cupom divulgado esgotou, expirou, foi desativado
  // ou virou VIP, o banner inteiro sai do ar em vez de continuar mostrando só o texto.
  if (code && coupon && String(coupon.code ?? "").toUpperCase() === code && !canPromoteCoupon(coupon, now)) return null;
  const promo = coupon && coupon.code === settings.banner_coupon_code && canPromoteCoupon(coupon, now)
    ? `Use o cupom ${coupon.code} e ganhe ${coupon.discount_percent}% de desconto` : "";
  const text = [settings.banner_text?.trim(), promo].filter(Boolean).join(" • ");
  return text ? { text, link: settings.banner_link || "", scrolling: !!settings.banner_scrolling, fontSize: clamp(settings.banner_font_size, 12, 40, 13), speed: clamp(settings.banner_speed, 1, 10, 3) } : null;
}
