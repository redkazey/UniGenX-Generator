import { z } from "zod";

export const MAX_UPDATE_SIZE = 200 * 1024 * 1024;
export const updateUploadSchema = z.object({
  action: z.literal("upload"),
  name: z.string().min(1).max(120).refine((name) => name.toLowerCase().endsWith(".apk"), "Envie um arquivo .apk"),
  size: z.number().int().min(4).max(MAX_UPDATE_SIZE),
});
export const updateSaveSchema = z.object({ action: z.literal("save"), title: z.string().trim().min(1).max(100), message: z.string().trim().max(1200), active: z.boolean() });
export const updateFinishSchema = z.object({ action: z.literal("finish"), path: z.string().regex(/^updates\/[0-9a-f-]{36}\.apk$/i), name: z.string().min(1).max(120).refine((name) => name.toLowerCase().endsWith(".apk")), size: z.number().int().min(4).max(MAX_UPDATE_SIZE) });
export type ApplicationUpdate = { version: string; title: string; message: string; fileName: string; size: number };
export type AdminApplicationUpdate = ApplicationUpdate & { active: boolean; file: boolean };
export function shouldShowUpdate(active: boolean, file: boolean, clicked: boolean) { return active && file && !clicked; }

export const UPDATE_NOTICE_DRAFTS = [
  { title: "Novo Update", message: "Uma nova versão do aplicativo está disponível. Baixe o APK gratuitamente e, após o download, abra o arquivo no Android para instalar a atualização." },
  { title: "Nova versão disponível", message: "Atualize seu aplicativo com o APK disponibilizado aqui. O download é gratuito. Quando terminar, abra o arquivo baixado no Android e siga as instruções de instalação." },
  { title: "Atualize seu aplicativo", message: "O APK de atualização já está disponível para download gratuito. Baixe o arquivo abaixo e instale a nova versão no seu dispositivo Android." },
] as const;
