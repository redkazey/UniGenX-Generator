import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { MAX_UPDATE_SIZE, shouldShowUpdate, updateUploadSchema, updateSaveSchema } from "@/lib/application-update";
const { rest, createSignedUrl } = vi.hoisted(() => ({ rest: vi.fn(), createSignedUrl: vi.fn() }));
vi.mock("@/server/db.server", () => ({ rest, resolveDbUrl: () => "https://storage.example.test", resolveDbKey: () => "test-only" }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ storage: { from: () => ({ createSignedUrl }) } }) }));
import { publicUpdate, prepareUpdateDownload, updateVisitor } from "@/server/application-update.server";
const row = { version: "f724fdde-b565-4d76-a130-a66dd4b26aba", title: "Novo Update", message: "Baixe gratuitamente", active: true, storage_path: "updates/test.apk", file_name: "novo.apk", file_size: 100 };

describe("aviso de atualização gratuito", () => {
  beforeEach(() => { rest.mockReset(); createSignedUrl.mockReset(); vi.stubEnv("JWT_SECRET", "unit-test-secret-not-used-by-the-app"); });
  afterEach(() => vi.unstubAllEnvs());
  it("só exibe aviso ativo com APK, sem clique anterior", () => {
    expect(shouldShowUpdate(true, true, false)).toBe(true);
    expect(shouldShowUpdate(false, true, false)).toBe(false);
    expect(shouldShowUpdate(true, false, false)).toBe(false);
    expect(shouldShowUpdate(true, true, true)).toBe(false);
  });
  it("aceita APK dentro do limite e recusa outro formato ou arquivo maior", () => {
    expect(updateUploadSchema.safeParse({ action: "upload", name: "novo.apk", size: MAX_UPDATE_SIZE }).success).toBe(true);
    expect(updateUploadSchema.safeParse({ action: "upload", name: "novo.zip", size: 100 }).success).toBe(false);
    expect(updateUploadSchema.safeParse({ action: "upload", name: "novo.apk", size: MAX_UPDATE_SIZE + 1 }).success).toBe(false);
    expect(updateSaveSchema.safeParse({ action: "save", title: " ", message: "texto", active: true }).success).toBe(false);
  });
  it("não retorna o caminho privado e reapresenta uma nova versão sem clique", async () => {
    rest.mockResolvedValueOnce([row]).mockResolvedValueOnce([]);
    expect(await publicUpdate("visitor-hash")).toEqual({ version: row.version, title: row.title, message: row.message, fileName: "novo.apk", size: 100 });
    expect(rest.mock.calls[1]?.[0]).toContain(`version=eq.${row.version}&visitor_hash=eq.visitor-hash`);
  });
  it("não repete a versão já clicada e respeita remoção manual", async () => {
    rest.mockResolvedValueOnce([row]).mockResolvedValueOnce([{ version: row.version }]);
    expect(await publicUpdate("hash")).toBeNull();
    rest.mockResolvedValueOnce([{ ...row, active: false }]);
    expect(await publicUpdate("hash")).toBeNull();
  });
  it("libera download sem pedido ou pagamento e grava clique idempotente", async () => {
    rest.mockResolvedValueOnce([row]).mockResolvedValueOnce([]);
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://storage.example.test/novo.apk" }, error: null });
    expect(await prepareUpdateDownload(row.version, "hash")).toBe("https://storage.example.test/novo.apk");
    expect(createSignedUrl).toHaveBeenCalledWith(row.storage_path, 120, { download: "novo.apk" });
    expect(rest.mock.calls[1]?.[0]).toBe("application_update_clicks?on_conflict=version,visitor_hash");
    expect(JSON.parse(rest.mock.calls[1]?.[1].body)).toEqual({ version: row.version, visitor_hash: "hash" });
    expect(rest.mock.calls.some(([path]) => path.startsWith("orders"))).toBe(false);
  });
  it("não registra clique se a liberação do download falhar", async () => {
    rest.mockResolvedValueOnce([row]);
    createSignedUrl.mockResolvedValue({ data: null, error: new Error("storage") });
    await expect(prepareUpdateDownload(row.version, "hash")).rejects.toThrow("Tente novamente");
    expect(rest).toHaveBeenCalledTimes(1);
  });
  it("recusa versões antigas e avisos desativados", async () => {
    rest.mockResolvedValueOnce([{ ...row, active: false }]);
    await expect(prepareUpdateDownload(row.version, "hash")).rejects.toThrow("não está mais disponível");
    rest.mockResolvedValueOnce([row]);
    await expect(prepareUpdateDownload("old-version", "hash")).rejects.toThrow("não está mais disponível");
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
  it("lembra o navegador por cookie assinado e substitui um cookie adulterado", () => {
    const first = updateVisitor(new Request("https://app.example.test/api/application-update"));
    expect(first.cookie).toContain("HttpOnly"); expect(first.cookie).toContain("Secure; SameSite=None; Partitioned");
    const cookie = first.cookie!.split(";")[0]!;
    expect(updateVisitor(new Request("https://app.example.test/api/application-update", { headers: { cookie } }))).toEqual({ hash: first.hash, cookie: null });
    const invalid = cookie.slice(0, cookie.lastIndexOf(".") + 1) + "é".repeat(64);
    const replaced = updateVisitor(new Request("https://app.example.test/api/application-update", { headers: { cookie: invalid } }));
    expect(replaced.hash).not.toBe(first.hash); expect(replaced.cookie).not.toBeNull();
  });
});
