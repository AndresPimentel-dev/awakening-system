import { createFileRoute, redirect } from "@tanstack/react-router";

// Passwords are now set and recovered on the sign-in page; old links land on the start screen.
export const Route = createFileRoute("/reset-password")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
