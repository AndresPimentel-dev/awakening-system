import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Creates the signed-in player's profile and starter data when they are missing. Safe to repeat. */
export const ensurePlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("provision_player", { p_user: context.userId });
    if (error) {
      console.error("[player] provision failed:", error.message);
      throw new Error("No se pudo preparar tu perfil.");
    }
    return { ok: true };
  });
