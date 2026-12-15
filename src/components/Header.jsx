import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  DollarSign,
  Activity,
  Edit3,
  Check,
  X,
  Image as ImageIcon,
  Bell
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useLife, reproducirAlarma } from '../context/LifeContext';

const FONDOS_PRESETS = [
  { name: 'Anime Original', url: '/fondo.jpg' },
  {
    name: 'Cyberpunk Neón',
    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1920&auto=format&fit=crop'
  },
  {
    name: 'Espacio Oscuro',
    url: 'https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?q=80&w=1920&auto=format&fit=crop'
  },
  {
    name: 'Montaña Minimal',
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1920&auto=format&fit=crop'
  },
  {
    name: 'Abstracto Oscuro',
    url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=1920&auto=format&fit=crop'
  }
];

export default function Header() {
  const { tasa, metas, setFondo, cargarTodo } = useLife();
  const [hora, setHora] = useState(new Date().toLocaleTimeString('es-VE'));
  const [editandoBinance, setEditandoBinance] = useState(false);
  const [nuevoMonto, setNuevoMonto] = useState('');
  const [mostrarFondos, setMostrarFondos] = useState(false);
  const [urlCustom, setUrlCustom] = useState('');

  const binanceObj = metas.find((m) => m.name?.toLowerCase() === 'binance');
  const binanceBalance = binanceObj?.current_amount ?? 0;

  useEffect(() => {
    const timer = setInterval(() => setHora(new Date().toLocaleTimeString('es-VE')), 1000);
    return () => clearInterval(timer);
  }, []);

  const guardarBinance = async () => {
    const monto = parseFloat(nuevoMonto.toString().replace(',', '.'));
    if (isNaN(monto)) return alert('Ingresa un número válido');

    let error;
    if (binanceObj) {
      ({ error } = await supabase
        .from('finances')
        .update({ current_amount: monto })
        .eq('id', binanceObj.id));
    } else {
      ({ error } = await supabase
        .from('finances')
        .insert([{ name: 'Binance', target_amount: 0, current_amount: monto }]));
    }

    if (error) {
      console.error(error);
      return alert('No se pudo guardar: ' + error.message);
    }
    setEditandoBinance(false);
    cargarTodo();
  };

  const pedirNotificaciones = async () => {
    if (!('Notification' in window)) return alert('Tu navegador no soporta notificaciones');
    const permiso = await Notification.requestPermission();
    reproducirAlarma();
    if (permiso === 'granted') {
      new Notification('🔔 Life Control', {
        body: 'Notificaciones y sonido activados correctamente.'
      });
    } else {
      alert('Permiso de notificaciones denegado. Actívalo en el candado de la barra de direcciones.');
    }
  };

  const subirArchivoFondo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setFondo(reader.result);
      setMostrarFondos(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <header className="flex flex-col gap-4 mb-6 bg-black/45 backdrop-blur-2xl p-5 rounded-2xl border border-white/10 shadow-2xl relative">
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-widest flex items-center gap-2 uppercase">
            <ShieldCheck className="text-blue-500" /> Life Control
          </h1>
          <p className="text-xs text-blue-300 mt-1 flex items-center gap-1 font-medium">
            <Activity size={14} /> SISTEMA ACTIVO • {hora}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <button
            onClick={() => setMostrarFondos(!mostrarFondos)}
            className="bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded-xl text-xs flex items-center gap-2 text-gray-200"
          >
            <ImageIcon size={16} className="text-purple-400" /> Fondo
          </button>

          <button
            onClick={pedirNotificaciones}
            className="bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded-xl text-xs flex items-center gap-2 text-gray-200"
          >
            <Bell size={16} className="text-yellow-400" /> Activar Alarmas
          </button>

          <div className="text-right bg-white/5 px-4 py-2 rounded-xl border border-white/10">
            <p className="text-[10px] text-gray-400 uppercase tracking-widest">Dólar BCV</p>
            <p className="font-bold text-green-400 text-lg">Bs. {tasa ? tasa.toFixed(2) : '...'}</p>
          </div>

          <div className="bg-yellow-500/10 px-4 py-2 rounded-xl border border-yellow-500/30 flex items-center gap-2 group">
            <DollarSign className="text-yellow-400 w-5 h-5" />
            <div>
              <p className="text-[10px] text-yellow-200/70 uppercase tracking-widest">Binance USDT</p>
              {editandoBinance ? (
                <div className="flex items-center gap-1 mt-0.5">
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoMonto}
                    onChange={(e) => setNuevoMonto(e.target.value)}
                    className="w-20 bg-black/60 border border-yellow-500/50 rounded px-1.5 py-0.5 text-white text-sm"
                    autoFocus
                  />
                  <button onClick={guardarBinance} className="text-green-400 p-1">
                    <Check size={16} />
                  </button>
                  <button onClick={() => setEditandoBinance(false)} className="text-red-400 p-1">
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="font-bold text-yellow-400 text-lg">${binanceBalance}</p>
                  <button
                    onClick={() => {
                      setEditandoBinance(true);
                      setNuevoMonto(binanceBalance);
                    }}
                    className="text-yellow-200/60 hover:text-yellow-200"
                  >
                    <Edit3 size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {mostrarFondos && (
        <div className="border-t border-white/10 pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 flex flex-wrap gap-2">
            {FONDOS_PRESETS.map((f, i) => (
              <button
                key={i}
                onClick={() => {
                  setFondo(f.url);
                  setMostrarFondos(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-blue-500/30 border border-white/10 text-xs text-white"
              >
                {f.name}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Pegar URL de imagen..."
                value={urlCustom}
                onChange={(e) => setUrlCustom(e.target.value)}
                className="flex-1 bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
              />
              <button
                onClick={() => {
                  if (urlCustom.trim()) {
                    setFondo(urlCustom.trim());
                    setMostrarFondos(false);
                    setUrlCustom('');
                  }
                }}
                className="bg-blue-500/30 px-3 rounded-lg text-xs"
              >
                OK
              </button>
            </div>
            <label className="cursor-pointer bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 rounded-lg px-3 py-1.5 text-xs text-center text-purple-200">
              Subir imagen desde PC
              <input type="file" accept="image/*" onChange={subirArchivoFondo} className="hidden" />
            </label>
          </div>
        </div>
      )}
    </header>
  );
}