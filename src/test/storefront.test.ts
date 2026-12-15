import { beforeEach, describe, expect, it, vi } from "vitest";
const { rest } = vi.hoisted(() => ({ rest: vi.fn() }));
vi.mock("@/server/db.server", () => ({ rest }));
import { getStorefrontData } from "@/server/storefront.server";
const settings = { price_config: 9.9, price_zip: 19.9, price_master: 25.9, config_stock_enabled: true, enable_audio_stock: true, price_audio_stock: 12.9, enable_config: false, enable_zip: false, enable_xml: false, enable_audio: false, enable_app: false, manual_generation: false, max_stock_quantity: 3, social_proof_mode: "off", visitors_mode: "off" };
beforeEach(() => { rest.mockReset(); rest.mockImplementation(async (path: string) => {
  if (path.startsWith("settings?")) return [settings];
  if (path === "rpc/config_stock_summary") return { available: 2, ready: 2, total: 5, used: 3, downloads: 3 };
  if (path === "rpc/audio_stock_public_summary") return { ready: 34 };
  return [];
}); });
describe("primeiro carregamento da loja", () => {
  it("entrega preços, disponibilidade e estoques juntos com uma leitura das configurações", async () => {
    const home = await getStorefrontData();
    expect(home.prices).toMatchObject({ config: 9.9, zip: 19.9 });
    expect(home.products).toMatchObject({ config: false, zip: false, xml: false, audio: false });
    expect(home.stock).toMatchObject({ price: 25.9, ready: 2, enabled: true });
    expect(home.audioStock).toMatchObject({ price: 12.9, ready: 34, enabled: true });
    expect(home.maxStockQuantity).toBe(3);
    expect(rest.mock.calls.filter(([path]) => path.startsWith("settings?"))).toHaveLength(1);
    expect(home.stock).not.toHaveProperty("downloads"); expect(home.audioStock).not.toHaveProperty("files");
  });
  it("não inventa disponibilidade quando as configurações não carregam", async () => {
    rest.mockRejectedValueOnce(new Error("conexão"));
    await expect(getStorefrontData()).rejects.toThrow("conexão");
  });
});
