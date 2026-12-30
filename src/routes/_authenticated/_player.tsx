import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Outlet,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { playerQuery } from "@/lib/queries";
import { ensurePlayer } from "@/lib/player.functions";
import { AppShell } from "@/components/player/shell";
import { ProgressProvider } from "@/components/player/ProgressFeedback";
import { Onboarding } from "@/components/player/Onboarding";
import { LoadingBlock } from "@/components/player/ui";

export const Route = createFileRoute("/_authenticated/_player")({
  loader: async ({ context }) => {
    const data = await context.queryClient.ensureQueryData(playerQuery);
    if (data.profile) return;
    // A session that started before the first sign-in could prepare the player: create it now.
    await ensurePlayer();
    await context.queryClient.fetchQuery({ ...playerQuery, staleTime: 0 });
  },
  pendingComponent: LoadingBlock,
  errorComponent: PlayerError,
  component: PlayerLayout,
});

function PlayerLayout() {
  const { data, refetch } = useSuspenseQuery(playerQuery);
  if (!data.profile) throw new Error("Player profile is missing");
  if (!data.profile.onboarded) {
    return (
      <Onboarding
        profile={data.profile}
        onDone={async () => {
          await refetch({ throwOnError: true });
        }}
      />
    );
  }
  return (
    <ProgressProvider>
      <AppShell profileName={data.profile.display_name}>
        <Outlet />
      </AppShell>
    </ProgressProvider>
  );
}

function PlayerError({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-display text-xl text-slate-100">El Sistema no pudo cargar tus datos.</p>
      <button
        className="btn-primary px-5 py-2.5"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Reintentar
      </button>
    </div>
  );
}
