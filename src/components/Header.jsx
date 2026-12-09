import { useState, useEffect } from 'react';
import { ShieldCheck, DollarSign, Activity, Edit3, Check, X } from 'lucide-react';
import { obtenerTasaDolar } from '../services/dolarApi';
import { supabase } from '../lib/supabaseClient';

export default function Header() {
  const [hora, setHora] = useState(new Date().toLocaleTimeString('es-VE'));
  const [tasa, setTasa] = useState(null);
  const [binanceBalance, setBinanceBalance] = useState(0);
  const [editandoBinance, setEditandoBinance] = useState(false);
  const [nuevoMonto, setNuevoMonto] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setHora(new Date().toLocaleTimeString('es-VE')), 1000);
    const cargarTasa = async () => setTasa(await obtenerTasaDolar());
    cargarTasa();
    const intervaloTasa = setInterval(cargarTasa, 1800000); 

    fetchBinance();
    const subscription = supabase.channel('cambios-binance')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'finances' }, (payload) => {
        if (payload.new.name === 'Binance') setBinanceBalance(payload.new.current_amount);
      }).subscribe();

    return () => { 
      clearInterval(timer); 
      clearInterval(intervaloTasa); 
      supabase.removeChannel(subscription);
    };
  }, []);

  const fetchBinance = async () => {
    const { data, error } = await supabase.from('finances').select('current_amount').eq('name', 'Binance').single();
    if (!error && data) setBinanceBalance(data.current_amount);
  };

  const guardarBinance = async () => {
    const montoLimpio = nuevoMonto.toString().replace(',', '.');
    const monto = parseFloat(montoLimpio);
    if (isNaN(monto)) return alert("Número inválido");
    
    setCargando(true);
    const { error } = await supabase.from('finances').update({ current_amount: monto }).eq('name', 'Binance');
    setCargando(false);

    if (error) {
      console.error("Error guardando Binance:", error);
      alert("No se pudo guardar. Revisa la consola (F12).");
    } else {
      setEditandoBinance(false);
      fetchBinance();
    }
  };

  return (
    <header className="flex flex-col md:flex-row justify-between items-center mb-8 bg-black/40 backdrop-blur-2xl p-6 rounded-2xl border border-white/10 gap-4 shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-500/10 rounded-full blur-2xl"></div>
      
      <div className="z-10">
        <h1 className="text-2xl font-black text-white tracking-widest flex items-center gap-2 uppercase drop-shadow-md">
          <ShieldCheck className="text-blue-500" /> Life Control
        </h1>
        <p className="text-xs text-blue-300 mt-1 flex items-center gap-1 font-medium">
          <Activity size={14}/> SISTEMA ACTIVO • {hora}
        </p>
      </div>
      
      <div className="flex flex-wrap gap-4 items-center z-10">
        <div className="text-right bg-black/40 px-5 py-2.5 rounded-xl border border-white/10 shadow-inner">
          <p className="text-[10px] text-gray-400 uppercase tracking-widest font-semibold">Dólar BCV</p>
          <p className="font-bold text-green-400 text-lg">Bs. {tasa ? tasa.toFixed(2) : '...'}</p>
        </div>

        <div className="bg-yellow-500/10 px-5 py-2.5 rounded-xl border border-yellow-500/30 flex items-center gap-3 group relative shadow-[0_0_20px_rgba(234,179,8,0.15)] hover:bg-yellow-500/20 transition-all">
          <DollarSign className="text-yellow-400 w-6 h-6" />
          <div>
            <p className="text-[10px] text-yellow-200/70 uppercase tracking-widest font-semibold">Binance USDT</p>
            
            {editandoBinance ? (
              <div className="flex items-center gap-1 mt-1">
                <input 
                  type="number" 
                  step="0.01"
                  value={nuevoMonto} 
                  onChange={(e) => setNuevoMonto(e.target.value)} 
                  className="w-20 bg-black/60 border border-yellow-500/50 rounded-lg px-2 py-1 text-white text-sm focus:outline-none focus:ring-1 focus:ring-yellow-500"
                  autoFocus
                />
                <button onClick={guardarBinance} disabled={cargando} className="text-green-400 hover:text-green-300 p-1 bg-black/30 rounded"><Check size={16}/></button>
                <button onClick={() => setEditandoBinance(false)} className="text-red-400 hover:text-red-300 p-1 bg-black/30 rounded"><X size={16}/></button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <p className="font-bold text-yellow-400 text-xl">${binanceBalance}</p>
                <button 
                  onClick={() => { setEditandoBinance(true); setNuevoMonto(binanceBalance); }} 
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-yellow-200/50 hover:text-yellow-200 p-1"
                  title="Editar saldo"
                >
                  <Edit3 size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}