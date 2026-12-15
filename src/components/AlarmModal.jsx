import { Bell, X } from 'lucide-react';
import { useLife, reproducirAlarma } from '../context/LifeContext';

export default function AlarmModal() {
  const { alarmaActiva, setAlarmaActiva } = useLife();
  if (!alarmaActiva) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-950/95 border-2 border-amber-400/60 rounded-3xl p-6 max-w-md w-full shadow-[0_0_50px_rgba(251,191,36,0.35)] text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-4 animate-bounce">
          <Bell className="text-amber-300" size={32} />
        </div>
        <h2 className="text-xl font-black text-amber-200 uppercase tracking-wider">
          {alarmaActiva.titulo}
        </h2>
        <p className="text-gray-100 mt-2 text-lg font-semibold">{alarmaActiva.cuerpo}</p>

        <div className="flex gap-3 mt-6">
          <button
            onClick={() => reproducirAlarma(alarmaActiva.cuerpo)}
            className="flex-1 bg-amber-500/30 hover:bg-amber-500/50 border border-amber-400/40 text-amber-100 py-2.5 rounded-xl font-bold text-xs"
          >
            Volver a sonar
          </button>
          <button
            onClick={() => {
              window.speechSynthesis?.cancel();
              setAlarmaActiva(null);
            }}
            className="flex-1 bg-rose-500/30 hover:bg-rose-500/50 border border-rose-400/40 text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <X size={15} /> Detener
          </button>
        </div>
      </div>
    </div>
  );
}