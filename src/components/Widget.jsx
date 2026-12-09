export default function Widget({ children, className = "" }) {
  return (
    <div className={`bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl p-5 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] transition-all duration-300 hover:bg-black/50 hover:border-blue-500/40 hover:-translate-y-1 ${className}`}>
      {children}
    </div>
  );
}