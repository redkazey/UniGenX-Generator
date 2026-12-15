import { createFileRoute, redirect } from "@tanstack/react-router";

// A tela de login antiga foi desativada: o acesso ao painel só existe pelo cadeado da página inicial.
export const Route = createFileRoute("/admin/login")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
});
