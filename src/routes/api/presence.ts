import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const clean = (value: unknown) => String(value ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
const WINDOW_MS = 90_000;

const countNow = async (rest: (path: string, init?: any) => Promise<any>) => {
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const rows = await rest(`site_presence?select=session_id&last_seen=gte.${encodeURIComponent(since)}&limit=500`).catch(() => [] as any[]);
  return Array.isArray(rows) ? rows.length : 0;
};

// Batimento de presença: a tela inicial avisa que a sessão continua aberta e recebe de volta
// quantas pessoas estão no site neste momento.
export const Route = createFileRoute("/api/presence")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { rest } = await import("@/server/db.server");
          return json({ count: await countNow(rest) });
        } catch {
          return json({ count: 0 });
        }
      },
      POST: async ({ request }) => {
        try {
          const { rest } = await import("@/server/db.server");
          const body: any = await request.json().catch(() => ({}));
          const id = clean(body?.sessionId);
          const now = new Date().toISOString();
          const stale = new Date(Date.now() - 10 * 60_000).toISOString();
          await rest(`site_presence?last_seen=lt.${encodeURIComponent(stale)}`, { method: "DELETE" }).catch(() => {});
          if (id) {
            await rest(`site_presence?session_id=eq.${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
            await rest("site_presence", { method: "POST", body: JSON.stringify({ session_id: id, last_seen: now }) }).catch(() => {});
          }
          return json({ ok: true, count: await countNow(rest) });
        } catch {
          return json({ ok: false, count: 0 });
        }
      },
    },
  },
});
