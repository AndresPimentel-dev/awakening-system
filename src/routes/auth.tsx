import { createFileRoute, redirect } from "@tanstack/react-router";

// The sign-in gate sends signed-out visitors to /auth; the sign-in screen lives at /.
export const Route = createFileRoute("/auth")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
