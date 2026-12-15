export default function Widget({ children, className = '' }) {
  return (
    <div
      className={`relative bg-slate-950/40 backdrop-blur-2xl border border-white/15 rounded-2xl p-5 shadow-[0_8px_32px_0_rgba(0,0,0,0.45)] transition-all duration-300 hover:bg-slate-950/50 hover:border-cyan-400/40 ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 via-transparent to-cyan-500/5" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}