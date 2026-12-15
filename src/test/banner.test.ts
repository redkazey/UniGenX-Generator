import { describe, expect, it } from "vitest";
import { canPromoteCoupon, makePromoBanner } from "@/lib/banner";

const coupon = { code: "OFERTA10", active: true, is_vip: false, discount_percent: 10, uses: 0, max_uses: null, expires_at: null };
describe("Banner de ofertas", () => {
  it("preserva o banner estático por padrão e permite ativar o movimento", () => {
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta" })?.scrolling).toBe(false);
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta", banner_scrolling: true })?.scrolling).toBe(true);
  });
  it("não exibe um banner desativado", () => {
    expect(makePromoBanner({ banner_active: false, banner_text: "Oferta", banner_coupon_code: coupon.code }, coupon)).toBeNull();
  });
  it("inclui o código e desconto do cupom selecionado mesmo sem outra mensagem", () => {
    expect(makePromoBanner({ banner_active: true, banner_coupon_code: coupon.code }, coupon)?.text).toBe("Use o cupom OFERTA10 e ganhe 10% de desconto");
  });
  it("não divulga outro cupom ou cupons indisponíveis", () => {
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta", banner_coupon_code: "OUTRO" }, coupon)?.text).toBe("Oferta");
    expect(canPromoteCoupon({ ...coupon, active: false })).toBe(false);
    expect(canPromoteCoupon({ ...coupon, is_vip: true })).toBe(false);
    expect(canPromoteCoupon({ ...coupon, uses: 1, max_uses: 1 })).toBe(false);
    expect(canPromoteCoupon({ ...coupon, expires_at: "2026-01-01" }, Date.UTC(2026, 11, 7))).toBe(false);
  });
  it("encerra o banner quando o cupom divulgado acaba", () => {
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta", banner_coupon_code: coupon.code }, { ...coupon, active: false })).toBeNull();
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta", banner_coupon_code: coupon.code }, { ...coupon, is_vip: true })).toBeNull();
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta", banner_coupon_code: coupon.code }, { ...coupon, uses: 1, max_uses: 1 })).toBeNull();
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta", banner_coupon_code: coupon.code }, { ...coupon, expires_at: "2026-01-01" }, Date.UTC(2026, 11, 7))).toBeNull();
  });
  it("mantém o banner sem cupom cadastrado", () => {
    expect(makePromoBanner({ banner_active: true, banner_text: "Oferta" })?.text).toBe("Oferta");
  });
});
