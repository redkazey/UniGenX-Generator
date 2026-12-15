import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/audio-stock")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { getPublicAudioSummary } = await import("@/server/audio-stock.server");
          const s = await getPublicAudioSummary();
          return new Response(JSON.stringify({ enabled: s.enabled && s.ready > 0, price: s.price, ready: s.ready, shown: s.shown }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
        } catch {
          return new Response(JSON.stringify({ enabled: false, price: 0, ready: 0, shown: 0 }), { headers: { "Content-Type": "application/json" } });
        }
      },
    },
  },
});
