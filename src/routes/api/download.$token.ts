import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/download/$token")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          const { loadPaidOrder, buildFiles, buildAudio, buildSingleFile, buildAppFile, consumeDownload } =
            await import("@/server/download.server");
          const { order, mac } = await loadPaidOrder(params.token);

          if (order.type === "master") {
            if (new URL(request.url).searchParams.has("file")) throw new Error("Este pedido libera apenas .config Master");
            const { downloadMaster } = await import("@/server/stock.server");
            const file = await downloadMaster(params.token);
            return new Response(new Uint8Array(file.data), { headers: { "Content-Type": file.mime, "Content-Disposition": `attachment; filename="${file.name}"`, "Cache-Control": "no-store" } });
          }

          // Pedido de áudio do estoque: entrega um google.wav real e marca como vendido.
          if (order.type === "audiostock") {
            const { takeAudioStock } = await import("@/server/audio-stock.server");
            const f = await takeAudioStock(order.id);
            await consumeDownload(params.token);
            return new Response(new Uint8Array(f.data), { status: 200, headers: { "Content-Type": f.mime, "Content-Disposition": `attachment; filename="${f.name}"`, "Cache-Control": "no-store" } });
          }

          // Pedido de aplicativo: entrega o APK enviado pelo painel.
          if (order.type === "app") {
            const app = await buildAppFile();
            await consumeDownload(params.token);
            return new Response(app.stream, {
              status: 200,
              headers: {
                "Content-Type": app.mime,
                "Content-Disposition": `attachment; filename="${app.name}"`,
                "Cache-Control": "no-store",
              },
            });
          }

          // Download individual: ?file=xml | config | audio. Sem o parâmetro, vale o tipo do pedido.
          const wanted = new URL(request.url).searchParams.get("file");
          let f;
          if (wanted === "audio") f = await buildAudio(order, mac);
          else if (wanted === "xml" || wanted === "config") f = buildSingleFile(order, mac, wanted);
          else f = order.type === "audio" ? await buildAudio(order, mac) : buildFiles(order, mac);
          // O download individual do cache.config.xml não consome o link de uso único:
          // só o download principal (.config, ZIP ou áudio) consome.
          // O download individual do cache.config.xml e do google.wav não consome o link de uso único:
          // só o download principal (.config, ZIP ou áudio) consome.
          if (wanted !== "xml" && wanted !== "audio") await consumeDownload(params.token);
          return new Response(new Uint8Array(f.data), {
            status: 200,
            headers: {
              "Content-Type": f.mime,
              "Content-Disposition": `attachment; filename="${f.name}"`,
              "Cache-Control": "no-store",
            },
          });
        } catch (e) {
          return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Erro" }), {
            status: 403,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
