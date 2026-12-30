import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { playerQuery } from "@/lib/queries";
import { pageHead } from "@/lib/page-head";
import { Dashboard } from "@/components/player/Dashboard";

export const Route = createFileRoute("/_authenticated/_player/sistema")({
  head: () => pageHead("Sistema", "Tu nivel, tus atributos y tu siguiente movimiento."),
  component: SystemPage,
});

function SystemPage() {
  const { data } = useSuspenseQuery(playerQuery);
  return <Dashboard {...data} />;
}
