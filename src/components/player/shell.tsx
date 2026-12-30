import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  Bot,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Network,
  Package,
  Swords,
  UserCog,
} from "lucide-react";
import { ManageAccountButton, SignOutButton } from "@lovable.dev/lovable-auth-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { lovable } from "@/integrations/lovable-client";

/** One player's cached data must never be shown to the next one. */
function useSignedOut(): () => void {
  const router = useRouter();
  const queryClient = useQueryClient();
  return () => {
    queryClient.clear();
    void router.invalidate();
  };
}

function AccountBadge() {
  const { data: session } = lovable.auth.useSession();
  const user = session?.user;
  const label = user?.name ?? user?.email ?? "Cuenta";
  return (
    <ManageAccountButton client={lovable.auth} locale="es">
      <button
        type="button"
        title="Gestionar cuenta"
        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-display text-slate-400 hover:text-amber-200 transition-colors"
      >
        {user?.image ? (
          <img src={user.image} alt="" className="h-[18px] w-[18px] shrink-0 rounded-full" />
        ) : (
          <UserCog size={18} className="shrink-0" />
        )}
        <span className="min-w-0 truncate">{label}</span>
      </button>
    </ManageAccountButton>
  );
}

const NAV_ITEMS = [
  { to: "/sistema", label: "Sistema", short: "Sistema", icon: LayoutDashboard, bottom: true },
  { to: "/misiones", label: "Misiones", short: "Misiones", icon: Swords, bottom: true },
  {
    to: "/habilidades",
    label: "Árbol de Habilidades",
    short: "Árbol",
    icon: Network,
    bottom: true,
  },
  {
    to: "/entrenamiento",
    label: "Entrenamiento",
    short: "Gimnasio",
    icon: Dumbbell,
    bottom: true,
  },
  { to: "/conocimiento", label: "Conocimiento", short: "Saber", icon: BookOpen, bottom: false },
  { to: "/estadisticas", label: "Estadísticas", short: "Stats", icon: BarChart3, bottom: false },
  { to: "/inventario", label: "Inventario", short: "Inventario", icon: Package, bottom: false },
  { to: "/asistente", label: "Asistente", short: "Asistente", icon: Bot, bottom: true },
] as const;

function BottomNav() {
  return (
    <nav
      aria-label="Principal"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden border-t border-emerald-300/15 bg-void-soft/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5">
        {NAV_ITEMS.filter((item) => item.bottom).map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="group flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-display font-medium uppercase tracking-wider transition-colors text-slate-400 hover:text-slate-200 data-[status=active]:text-emerald-300"
          >
            <span className="relative group-data-[status=active]:drop-shadow-[0_0_8px_rgba(96,190,151,0.65)]">
              <item.icon size={20} strokeWidth={1.8} />
              <span className="hidden group-data-[status=active]:block absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-300 shadow-glow-sm" />
            </span>
            {item.short}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function MobileTopBar() {
  const onSignedOut = useSignedOut();
  return (
    <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-emerald-300/15 bg-void-soft/92 backdrop-blur-xl px-4 py-2">
      <p className="min-w-0 truncate font-display font-bold tracking-[0.18em] text-slate-100 text-sm">
        AWAKENING
      </p>
      <nav aria-label="Más secciones" className="flex shrink-0 items-center">
        {NAV_ITEMS.filter((item) => !item.bottom).map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-label={item.label}
            title={item.label}
            className="p-2.5 rounded-lg text-slate-400 hover:text-amber-200 data-[status=active]:text-emerald-300"
          >
            <item.icon size={19} />
          </Link>
        ))}
        <ManageAccountButton client={lovable.auth} locale="es">
          <button
            type="button"
            aria-label="Gestionar cuenta"
            title="Gestionar cuenta"
            className="p-2.5 rounded-lg text-slate-400 hover:text-amber-200"
          >
            <UserCog size={19} />
          </button>
        </ManageAccountButton>
        <SignOutButton client={lovable.auth} callbackURL="/" onSignedOut={onSignedOut}>
          <button
            type="button"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="p-2.5 rounded-lg text-slate-400 hover:text-rose-300"
          >
            <LogOut size={19} />
          </button>
        </SignOutButton>
      </nav>
    </header>
  );
}

function SideNav({ profileName }: { profileName: string }) {
  const onSignedOut = useSignedOut();
  return (
    <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 flex-col border-r border-amber-200/10 bg-void-soft/90 backdrop-blur-xl z-40">
      <div className="px-5 pt-6 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg border border-amber-300/40 flex items-center justify-center shadow-glow-sm">
            <span className="font-display font-bold text-amber-200 text-lg">A</span>
          </div>
          <div>
            <p className="font-display font-bold tracking-[0.18em] text-slate-100 text-sm leading-none">
              AWAKENING
            </p>
            <p className="hud-label mt-1">SYSTEM v1.0</p>
          </div>
        </div>
      </div>
      <div className="px-5 pb-4">
        <div className="glass-panel px-3 py-2.5">
          <p className="hud-label">Jugador</p>
          <p className="font-display font-semibold text-emerald-100 truncate">{profileName}</p>
        </div>
      </div>
      <nav aria-label="Principal" className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-display font-medium tracking-wide transition-all duration-200 border border-transparent text-slate-400 hover:text-slate-200 hover:bg-emerald-300/5 data-[status=active]:text-emerald-200 data-[status=active]:bg-emerald-300/10 data-[status=active]:border-emerald-300/25 data-[status=active]:shadow-glow-sm"
          >
            <item.icon size={18} strokeWidth={1.8} />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 space-y-3">
        <AccountBadge />
        <SignOutButton client={lovable.auth} callbackURL="/" onSignedOut={onSignedOut}>
          <button
            type="button"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-display text-slate-400 hover:text-rose-300 transition-colors"
          >
            <LogOut size={18} />
            Cerrar sesión
          </button>
        </SignOutButton>
        <p className="hud-label text-center">El Sistema observa. Evoluciona.</p>
      </div>
    </aside>
  );
}

export function AppShell({ profileName, children }: { profileName: string; children: ReactNode }) {
  const online = useOnline();
  return (
    <div className="min-h-screen">
      <SideNav profileName={profileName} />
      <MobileTopBar />
      <main className="lg:pl-64">
        {!online && (
          <p
            role="status"
            className="bg-amber-400/10 border-b border-amber-400/30 px-4 py-2 text-center text-sm text-amber-200"
          >
            Sin conexión. Los cambios no se guardarán hasta que vuelvas a conectarte.
          </p>
        )}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 pb-28 lg:pb-10">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row items-start justify-between gap-4 mb-5 animate-fade-in">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-slate-100">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 flex-wrap gap-2">{right}</div>}
    </div>
  );
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}
