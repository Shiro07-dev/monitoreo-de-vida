import { useState, useEffect, useRef } from 'react';
import Widget from '../../components/Widget';
import { Timer, Bell } from 'lucide-react';
import { reproducirAlarma } from '../../context/LifeContext';

export default function FocusWidget() {
  const [tiempo, setTiempo] = useState(25 * 60);
  const [activo, setActivo] = useState(false);
  const avisadoRef = useRef(false);

  useEffect(() => {
    let intervalo = null;
    if (activo && tiempo > 0) {
      intervalo = setInterval(() => setTiempo((t) => t - 1), 1000);
    } else if (tiempo === 0 && !avisadoRef.current) {
      avisadoRef.current = true;
      setActivo(false);
      reproducirAlarma();
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('🎯 Pomodoro completado', {
          body: 'Toma un descanso de 5 minutos.'
        });
      }
    }
    return () => clearInterval(intervalo);
  }, [activo, tiempo]);

  const formatear = () =>
    `${Math.floor(tiempo / 60)
      .toString()
      .padStart(2, '0')}:${(tiempo % 60).toString().padStart(2, '0')}`;

  const reiniciar = () => {
    setActivo(false);
    setTiempo(25 * 60);
    avisadoRef.current = false;
  };

  return (
    <Widget>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Timer className="text-red-400" />
          <h2 className="text-md font-semibold">Modo Enfoque</h2>
        </div>
        <button
          onClick={reiniciar}
          className="text-[10px] text-gray-400 hover:text-white border border-white/10 px-2 py-1 rounded-lg"
        >
          Reiniciar
        </button>
      </div>
      <div className="text-center">
        <h3 className="text-5xl font-mono font-bold text-red-100 mb-2 drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]">
          {formatear()}
        </h3>
        <p className="text-[10px] text-gray-400 mb-4 uppercase tracking-widest">
          Kali Linux / Inglés
        </p>
        <button
          onClick={() => {
            if (tiempo === 0) reiniciar();
            avisadoRef.current = false;
            setActivo(!activo);
          }}
          className={`w-full py-2 rounded-lg font-bold transition-all border text-sm ${
            activo
              ? 'bg-red-500/40 text-white border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]'
              : 'bg-red-500/10 hover:bg-red-500/30 text-red-300 border-red-500/30'
          }`}
        >
          {activo ? 'Pausar' : 'Iniciar'}
        </button>
      </div>
    </Widget>
  );
}