import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

// The player's data is read in the browser, so the gate and everything under it render there.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/" });
    return { user: context.session.user };
  },
  component: () => <Outlet />,
});
