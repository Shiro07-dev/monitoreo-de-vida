import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, X, User } from 'lucide-react';
import { ejecutarComandoMaestroIA } from '../services/aiService';
import { useLife } from '../context/LifeContext';

const EJEMPLOS = [
  'Suma $5 al carro',
  'Agrega gasto de $3 en Comida',
  'Crea hábito Meditar a las 07:00',
  'Crea nota: repasar Nmap'
];

export default function MasterAI() {
  const { tasa, metas, gastos, habitos, notas, horario, alarmas, ejecutarAccionesIA } = useLife();
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [estado, setEstado] = useState('idle'); // idle | thinking | applying
  const [historial, setHistorial] = useState([
    {
      rol: 'ia',
      texto: '¡Hola! Soy tu Agente Maestro. Escríbeme qué quieres cambiar y lo haré al instante.'
    }
  ]);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [historial, estado]);

  const enviar = async (e) => {
    e.preventDefault();
    const texto = mensaje.trim();
    if (!texto || estado !== 'idle') return;

    setMensaje('');
    setHistorial((prev) => [...prev, { rol: 'user', texto }]);
    setEstado('thinking');

    try {
      const contexto = {
        tasa,
        metas,
        gastos: gastos.slice(0, 8),
        habitos,
        notas: notas.slice(0, 5),
        horario: horario.slice(0, 10),
        alarmas
      };

      const res = await ejecutarComandoMaestroIA(texto, contexto);

      if (Array.isArray(res.actions) && res.actions.length > 0) {
        setEstado('applying');
        await ejecutarAccionesIA(res.actions);
      }

      setHistorial((prev) => [
        ...prev,
        { rol: 'ia', texto: res.reply || 'Cambios aplicados correctamente.' }
      ]);
    } catch (err) {
      console.error(err);
      setHistorial((prev) => [
        ...prev,
        { rol: 'ia', texto: 'No pude conectar con el servidor de IA, pero puedes intentar de nuevo.' }
      ]);
    } finally {
      setEstado('idle');
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!abierto ? (
        <button
          onClick={() => setAbierto(true)}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white px-5 py-3 rounded-full shadow-[0_0_25px_rgba(139,92,246,0.6)] flex items-center gap-2 font-bold text-sm transition-all"
        >
          <Sparkles size={18} /> IA Maestra
        </button>
      ) : (
        <div className="w-80 md:w-96 bg-black/90 backdrop-blur-2xl border border-indigo-500/40 rounded-2xl shadow-2xl p-4 flex flex-col gap-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
              <Bot size={18} /> Agente Maestro IA
            </h3>
            <button
              onClick={() => setAbierto(false)}
              className="text-gray-400 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>

          {/* Historial de chat */}
          <div
            ref={scrollRef}
            className="bg-indigo-950/50 border border-indigo-500/20 rounded-xl p-3 h-48 overflow-y-auto space-y-2 text-xs"
          >
            {historial.map((m, i) => (
              <div
                key={i}
                className={`flex gap-2 ${m.rol === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.rol === 'ia' && (
                  <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 h-fit">
                    <Bot size={12} />
                  </div>
                )}
                <div
                  className={`px-3 py-2 rounded-xl max-w-[78%] leading-relaxed ${
                    m.rol === 'user'
                      ? 'bg-blue-600/60 text-white'
                      : 'bg-white/10 text-indigo-50'
                  }`}
                >
                  {m.texto}
                </div>
                {m.rol === 'user' && (
                  <div className="p-1.5 rounded-lg bg-blue-500/30 text-blue-200 h-fit">
                    <User size={12} />
                  </div>
                )}
              </div>
            ))}

            {estado === 'thinking' && (
              <div className="text-[11px] text-indigo-300 animate-pulse">
                Pensando respuesta...
              </div>
            )}
            {estado === 'applying' && (
              <div className="text-[11px] text-cyan-300 animate-pulse">
                Aplicando cambios en tus módulos...
              </div>
            )}
          </div>

          {/* Ejemplos rápidos */}
          <div className="flex flex-wrap gap-1">
            {EJEMPLOS.map((ej, i) => (
              <button
                key={i}
                onClick={() => setMensaje(ej)}
                className="text-[10px] bg-white/5 hover:bg-indigo-500/30 border border-white/10 px-2 py-1 rounded-lg text-gray-300 transition-all"
              >
                {ej}
              </button>
            ))}
          </div>

          <form onSubmit={enviar} className="flex gap-2">
            <input
              type="text"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Escribe: hola, suma $5 al carro..."
              className="flex-1 bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={estado !== 'idle'}
              className="bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 p-2.5 rounded-xl text-white transition-all"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}