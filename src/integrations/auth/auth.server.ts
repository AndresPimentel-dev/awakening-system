// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { createAuthServer, type AuthServer } from "@lovable.dev/lovable-auth-js/server";

import { AUTH_SETUP } from "@/integrations/auth/setup";

let instance: AuthServer | null = null;

export function getAuth(): AuthServer {
  if (!instance) {
    instance = createAuthServer({
      setup: AUTH_SETUP,
      trustRequestOrigin: true,
      errorURL: "/",
      hooks: {
        session: {
          create: {
            // Replaces the source project's sign-up trigger: the first sign-in creates the
            // player's profile and starter data. Runs on every sign-in, so it must stay idempotent.
            before: async ({ user }) => {
              try {
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const { error } = await supabaseAdmin.rpc("provision_player", { p_user: user.id });
                if (error) console.error("Could not prepare the player profile", error.message);
              } catch (error) {
                console.error("Could not prepare the player profile", error);
              }
            },
          },
        },
      },
    });
  }
  return instance;
}
