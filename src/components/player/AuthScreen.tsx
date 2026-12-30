import { SignInButton, SignUpButton } from "@lovable.dev/lovable-auth-js";
import { useRouter } from "@tanstack/react-router";
import { lovable } from "@/integrations/lovable-client";
import { SystemLogo } from "./SystemLogo";

export function AuthScreen({ failed = false, detail }: { failed?: boolean; detail?: string }) {
  const router = useRouter();
  const onSignedIn = () => {
    void router.invalidate();
  };

  return (
    <div className="min-h-screen grid-bg relative flex items-center justify-center p-4 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at 50% 0%, rgba(14,165,233,0.12), transparent 60%)",
        }}
      />
      <div className="relative w-full max-w-sm animate-fade-in">
        <div className="flex flex-col items-center mb-8">
          <SystemLogo size={72} />
          <h1
            className="font-display text-3xl font-bold tracking-[0.25em] text-slate-100 mt-4"
            style={{ textShadow: "0 0 24px rgba(34,211,238,0.4)" }}
          >
            AWAKENING
          </h1>
          <p className="hud-label mt-1">SYSTEM · Protocolo de acceso</p>
        </div>

        <div className="glass-panel-strong p-6 space-y-4">
          {failed && (
            <div role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3">
              <p className="text-sm text-rose-200">No se completó el inicio de sesión.</p>
              {detail && <p className="mt-1 text-xs text-rose-200/80">{detail}</p>}
            </div>
          )}

          <SignInButton
            client={lovable.auth}
            callbackURL="/sistema"
            errorCallbackURL="/"
            locale="es"
            onSignedIn={onSignedIn}
            render={(props, { pending, error }) => (
              <>
                <button type="button" {...props} className="btn-primary w-full py-3">
                  {pending ? "Conectando..." : failed ? "Intentar de nuevo" : "Acceder al Sistema"}
                </button>
                {error && (
                  <p role="alert" className="text-sm text-rose-300">
                    {error.message}
                  </p>
                )}
              </>
            )}
          />

          <SignUpButton
            client={lovable.auth}
            callbackURL="/sistema"
            errorCallbackURL="/"
            locale="es"
            onSignedIn={onSignedIn}
            render={(props, { pending, error }) => (
              <>
                <button
                  type="button"
                  {...props}
                  className="w-full py-3 rounded-lg border border-cyan-400/30 font-display text-sm font-semibold uppercase tracking-wider text-cyan-200 transition-colors hover:bg-cyan-400/10"
                >
                  {pending ? "Conectando..." : "Iniciar despertar"}
                </button>
                {error && (
                  <p role="alert" className="text-sm text-rose-300">
                    {error.message}
                  </p>
                )}
              </>
            )}
          />

          <p className="text-xs text-slate-500 text-center leading-relaxed">
            Entra con tu correo y contraseña o con un código por correo. Si olvidaste tu contraseña
            o vienes de la versión anterior, pulsa «Acceder al Sistema» y elige una nueva allí.
          </p>
          <p className="text-xs text-slate-500 text-center leading-relaxed">
            Al despertar, el Sistema registrará tu perfil, tus objetivos y tu árbol de habilidades
            inicial.
          </p>
        </div>
      </div>
    </div>
  );
}
