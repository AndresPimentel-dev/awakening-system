import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthScreen } from "@/components/player/AuthScreen";

const title = "AWAKENING SYSTEM — Tu evolución como un RPG";
const description =
  "Convierte tus objetivos en misiones, sube de nivel y haz crecer tu árbol de habilidades.";

export const Route = createFileRoute("/")({
  validateSearch: (search): { error?: string; error_description?: string } => {
    const error = search["error"];
    const detail = search["error_description"];
    return {
      ...(typeof error === "string" && error ? { error } : {}),
      ...(typeof detail === "string" && detail ? { error_description: detail } : {}),
    };
  },
  beforeLoad: ({ context, search }) => {
    if (context.session && !search.error) throw redirect({ to: "/sistema", replace: true });
  },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const search = Route.useSearch();
  return (
    <AuthScreen
      failed={Boolean(search.error)}
      {...(search.error_description ? { detail: search.error_description } : {})}
    />
  );
}
