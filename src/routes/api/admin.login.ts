import { createFileRoute } from "@tanstack/react-router";

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/admin/login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const a = await import("@/server/admin.server");
          const ip = a.clientIp(request);
          if (a.isLimited(ip)) return json({ error: "Muitas tentativas. Tente novamente em 15 minutos." }, 429);

          const body: any = await request.json().catch(() => ({}));
          const password = String(body.password ?? "");
          if (!password) return json({ error: "Informe a senha do administrador." }, 400);

          // A credencial inicial é calculada no servidor e continua válida enquanto o
          // Supabase não estiver configurado. Nenhum segredo é enviado ao frontend.
          const admin = await a.getAdmin();
          const valid = await a.verifySecret(password, admin.password_hash);
          if (!valid) {
            a.registerFailure(ip);
            return json({ error: "Senha incorreta." }, 401);
          }

          a.clearFailures(ip);
          return json({ token: a.signToken() });
        } catch (error) {
          console.error("Falha no login administrativo:", error);
          return json({ error: "Não foi possível validar o acesso. Verifique a configuração do servidor." }, 500);
        }
      },
    },
  },
});

