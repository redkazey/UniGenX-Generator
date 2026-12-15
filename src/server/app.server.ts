import { rest } from "./db.server";

export type AppInfo = {
  file: boolean;
  active: boolean;
  displayName: string;
  fileName: string;
  size: number;
  chunks: number;
  price: number;
};

// Lê os dados do aplicativo (arquivo enviado + nome, preço e chave do painel).
export async function getAppInfo(sharedSettings?: any): Promise<AppInfo> {
  let base: any = null;
  let st: any = null;
  try {
    const rows = await rest<any[]>("app_base?id=eq.1&select=file_name,display_name,size,chunks");
    base = rows[0] ?? null;
  } catch {
    base = null;
  }
  try {
    const rows = sharedSettings ? [sharedSettings] : await rest<any[]>("settings?id=eq.1&select=enable_app,price_app,app_name");
    st = rows[0] ?? null;
  } catch {
    st = null;
  }
  return {
    file: !!base,
    active: !!base && st?.enable_app === true,
    displayName: String(st?.app_name ?? base?.display_name ?? "Aplicativo").trim() || "Aplicativo",
    fileName: String(base?.file_name ?? "app.apk"),
    size: Number(base?.size) || 0,
    chunks: Number(base?.chunks) || 0,
    price: Math.max(0, Number(st?.price_app) || 0),
  };
}

// Entrega o APK em partes, sem carregar os ~70 MB inteiros na memória.
export function streamApp(info: AppInfo): ReadableStream<Uint8Array> {
  const BATCH = 4;
  let next = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (next >= info.chunks) {
        controller.close();
        return;
      }
      const rows = await rest<any[]>(`app_base_chunks?select=idx,data_b64&order=idx.asc&limit=${BATCH}&offset=${next}`);
      if (!rows.length) {
        controller.close();
        return;
      }
      for (const row of rows) {
        controller.enqueue(new Uint8Array(Buffer.from(String(row.data_b64 ?? ""), "base64")));
      }
      next += rows.length;
    },
    cancel() {
      next = info.chunks;
    },
  });
}

export function appFileName(info: AppInfo): string {
  const raw = info.fileName.toLowerCase().endsWith(".apk") ? info.fileName : `${info.displayName}.apk`;
  return raw.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "app.apk";
}
