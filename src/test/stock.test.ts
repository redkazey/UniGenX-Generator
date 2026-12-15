import { describe, it, expect } from "vitest";
import { canReuseFile, reuseDeadline, masterAvailable, stockMessage, validateConfigFile } from "@/lib/stock";
describe("estoque de configurações", () => {
  it("só retorna arquivos utilizados autorizados e nunca no modo desligado", () => { expect(canReuseFile("off", true, false)).toBe(false); expect(canReuseFile("auto", false, false)).toBe(false); expect(canReuseFile("manual", true, true)).toBe(false); expect(canReuseFile("manual", true, false)).toBe(true); expect(canReuseFile("auto", true, false)).toBe(true); });
  it("prevê retorno dez minutos após o estoque zerar somente no automático", () => { const empty = "2026-12-10T10:00:00.000Z"; expect(reuseDeadline("auto", empty)).toBe("2026-12-10T10:10:00.000Z"); expect(reuseDeadline("manual", empty)).toBeNull(); expect(reuseDeadline("off", empty)).toBeNull(); expect(reuseDeadline("auto", null)).toBeNull(); });
  it("Master depende de seu próprio controle e de arquivos livres, não da geração", () => { expect(masterAvailable({ enabled: true, ready: 1, price: 12 })).toBe(true); expect(masterAvailable({ enabled: false, ready: 1, price: 12 })).toBe(false); expect(masterAvailable({ enabled: true, ready: 0, price: 12 })).toBe(false); });
  it("não vende Master sem preço próprio definido", () => { expect(masterAvailable({ enabled: true, ready: 2, price: 0 })).toBe(false); });
  it("avisa últimos lotes de um a cinco", () => { expect(stockMessage(1)).toBe("Últimos lotes"); expect(stockMessage(5)).toBe("Últimos lotes"); });
  it("avisa reabastecido somente acima de dez", () => { expect(stockMessage(10)).toBe("Estoque disponível"); expect(stockMessage(11)).toBe("Estoque reabastecido"); });
  it("não apresenta estoque zero como disponível", () => { expect(stockMessage(0)).toBe("Estoque esgotado"); });
  it("aceita somente config não vazio dentro do limite por arquivo", () => { expect(validateConfigFile("lote.config", 100)).toBeNull(); expect(validateConfigFile("lote.zip", 100)).not.toBeNull(); expect(validateConfigFile("lote.config", 0)).not.toBeNull(); expect(validateConfigFile("lote.config", 1048577)).not.toBeNull(); });
});