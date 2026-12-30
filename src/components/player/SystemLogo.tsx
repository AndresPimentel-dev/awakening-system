export function SystemLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      className="relative flex items-center justify-center rounded-xl border border-cyan-400/40"
      style={{
        width: size,
        height: size,
        boxShadow: "0 0 24px rgba(34,211,238,0.35), inset 0 0 18px rgba(34,211,238,0.15)",
      }}
    >
      <svg
        width={size * 0.6}
        height={size * 0.6}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#22d3ee"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 2 L12 10" />
        <path d="M5 6 L12 10 L19 6" />
        <path d="M4 14 L12 22 L20 14" />
        <path d="M4 14 L12 10 L20 14" />
        <circle cx="12" cy="6" r="1.4" fill="#22d3ee" stroke="none" />
      </svg>
    </div>
  );
}
