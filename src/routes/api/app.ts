import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export const Route = createFileRoute("/api/app")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { getAppInfo, streamApp, appFileName } = await import("@/server/app.server");
          const info = await getAppInfo();
          if (!info.file || !info.active) return json({ error: "Aplicativo indisponível" }, 404);

          // Sem ?download=1 devolve só os dados para a tela montar o botão.
          if (new URL(request.url).searchParams.get("download") !== "1") {
            return json({ active: true, name: info.displayName, price: info.price, free: info.price <= 0, size: info.size });
          }

          // Loja fechada: nem quem já tem o link direto consegue baixar o arquivo.
          const { rest } = await import("@/server/db.server");
          const storeRow = await rest<any[]>("settings?id=eq.1&select=store_open")
            .then((r) => r[0] ?? null)
            .catch(() => null);
          if (storeRow && storeRow.store_open === false) {
            return json({ error: "Loja fechada no momento" }, 403);
          }

          // Aplicativo com preço precisa passar pelo pagamento antes de liberar o arquivo.
          if (info.price > 0) return json({ error: "Este aplicativo é pago" }, 402);

          return new Response(streamApp(info), {
            status: 200,
            headers: {
              "Content-Type": "application/vnd.android.package-archive",
              "Content-Disposition": `attachment; filename="${appFileName(info)}"`,
              "Cache-Control": "no-store",
            },
          });
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : "Erro" }, 500);
        }
      },
    },
  },
});
