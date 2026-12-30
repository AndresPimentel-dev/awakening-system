import { useEffect, useId, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function Panel({
  children,
  className = "",
  strong = false,
}: {
  children: ReactNode;
  className?: string;
  strong?: boolean;
}) {
  return (
    <div className={`${strong ? "glass-panel-strong" : "glass-panel"} ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="font-display text-lg font-semibold tracking-wide text-slate-100 uppercase">
        {children}
      </h2>
      {right}
    </div>
  );
}

export function RankBadge({ rank, size = "md" }: { rank: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "w-7 h-7 text-sm", md: "w-10 h-10 text-lg", lg: "w-16 h-16 text-3xl" };
  const colors: Record<string, string> = {
    E: "border-slate-500/50 text-slate-300",
    D: "border-cyan-400/50 text-cyan-300",
    C: "border-sky-400/50 text-sky-300",
    B: "border-amber-400/50 text-amber-300",
    A: "border-rose-400/50 text-rose-300",
    S: "border-yellow-300/70 text-yellow-200 shadow-glow",
  };
  return (
    <div
      className={`${sizes[size]} ${colors[rank] ?? colors["E"]} shrink-0 border-2 flex items-center justify-center font-display font-bold rounded-md`}
      style={{ textShadow: "0 0 12px currentColor" }}
    >
      {rank}
    </div>
  );
}

export function ProgressBar({
  pct,
  className = "",
  height = "h-2",
}: {
  pct: number;
  className?: string;
  height?: string;
}) {
  return (
    <div className={`w-full ${height} rounded-full bg-slate-800/70 overflow-hidden ${className}`}>
      <div
        className="h-full rounded-full transition-all duration-700 ease-out"
        style={{
          width: `${Math.min(100, Math.max(0, pct))}%`,
          background: "linear-gradient(90deg, #278f6c, #bda35e)",
          boxShadow: "0 0 10px rgba(96,190,151,0.42)",
        }}
      />
    </div>
  );
}

export function StatusPill({
  children,
  tone = "cyan",
}: {
  children: ReactNode;
  tone?: "cyan" | "amber" | "rose" | "emerald" | "slate";
}) {
  const tones = {
    cyan: "border-cyan-400/40 text-cyan-300 bg-cyan-400/10",
    amber: "border-amber-400/40 text-amber-300 bg-amber-400/10",
    rose: "border-rose-400/40 text-rose-300 bg-rose-400/10",
    emerald: "border-emerald-400/40 text-emerald-300 bg-emerald-400/10",
    slate: "border-slate-500/40 text-slate-400 bg-slate-500/10",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className={`fixed z-50 inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 glass-panel-strong w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-md"} max-h-[88vh] overflow-y-auto animate-fade-in rounded-b-none sm:rounded-xl`}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-cyan-400/15 bg-void-panel/95 backdrop-blur-xl">
            <Dialog.Title className="min-w-0 font-display font-semibold text-slate-100 tracking-wide">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Cerrar"
              className="p-1.5 shrink-0 rounded-lg hover:bg-cyan-400/10 text-slate-400 hover:text-cyan-300 transition-colors"
            >
              <X size={18} />
            </Dialog.Close>
          </div>
          <div className="p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Give each award its own `key` so the same amount shows again. */
export function XpToast({ amount }: { amount: number }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 2200);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <div
      role="status"
      className="fixed left-1/2 -translate-x-1/2 top-24 z-[60] pointer-events-none"
    >
      <div
        className="font-display font-bold text-2xl text-cyan-300 animate-float-up"
        style={{ textShadow: "0 0 20px rgba(34,211,238,0.8)" }}
      >
        +{amount} XP
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-rose-300 mt-2">
      {children}
    </p>
  );
}

export function LoadingBlock({ label = "Sincronizando con el Sistema..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 rounded-full border-2 border-cyan-400/20" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-cyan-300 animate-spin" />
        <div className="absolute inset-2 rounded-full border border-cyan-400/10" />
      </div>
      <p className="hud-label animate-pulse">{label}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
      <div className="text-cyan-400/50">{icon}</div>
      <p className="font-display text-slate-300">{title}</p>
      {hint && <p className="text-xs text-slate-400 max-w-72">{hint}</p>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="hud-label block mb-1.5">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={id} className="input-system h-auto">
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}
