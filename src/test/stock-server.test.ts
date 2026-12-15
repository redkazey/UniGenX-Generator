import { describe, expect, it, vi, beforeEach } from "vitest";
const { rest } = vi.hoisted(() => ({ rest: vi.fn() }));
vi.mock("@/server/db.server", () => ({ rest }));
import { downloadMaster, reserveMaster, getStockSummary } from "@/server/stock.server";
describe("entrega e estoque Master", () => {
  beforeEach(() => rest.mockReset());
  it("recusa reserva sem estoque antes de iniciar pagamento", async () => {
    rest.mockResolvedValue(false);
    await expect(reserveMaster("order-1")).rejects.toThrow("Nenhum pagamento foi iniciado");
    expect(rest).toHaveBeenCalledWith("rpc/reserve_config_stock", { method: "POST", body: JSON.stringify({ p_order: "order-1" }) });
  });
  it("entrega os bytes originais sem regenerar a config", async () => {
    const original = Buffer.from("#config original\r\nchave=valor\r\n");
    rest.mockResolvedValue({ name: "original.config", data: original.toString("base64") });
    const result = await downloadMaster("token");
    expect(result.name).toBe("original.config"); expect(result.data.equals(original)).toBe(true);
    expect(rest).toHaveBeenCalledWith("rpc/consume_config_stock", { method: "POST", body: JSON.stringify({ p_token: "token" }) });
  });
  it("mantém falha de token consumido sem entregar novamente", async () => {
    rest.mockImplementationOnce(async () => { throw new Error("Download indisponível"); });
    await expect(downloadMaster("used-token")).rejects.toThrow("Download indisponível");
  });
  it("consulta retorno automático antes de contar e usa preço Master independente", async () => {
    rest.mockResolvedValueOnce({ available: 2, ready: 2, used: 0, total: 2, downloads: 2 }).mockResolvedValueOnce([{ price_master: 23, config_stock_enabled: true, config_stock_reuse_mode: "auto", config_stock_empty_since: "2026-12-10T10:00:00.000Z" }]);
    const stock = await getStockSummary(); expect(stock.price).toBe(23); expect(stock.reopensAt).toBe("2026-12-10T10:10:00.000Z"); expect(rest.mock.calls[0]?.[0]).toBe("rpc/config_stock_summary");
  });
});