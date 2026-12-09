import { useState, useEffect } from 'react';
import Widget from '../../components/Widget';
import { Wallet, Target, Smartphone, Monitor, Plus, Edit3, Check, X, Trash2, TrendingDown, Bot } from 'lucide-react';
import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer } from 'recharts';
import { supabase } from '../../lib/supabaseClient';
import { obtenerTasaDolar } from '../../services/dolarApi'; 

export default function FinanceWidget() {
  const [metas, setMetas] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [editando, setEditando] = useState(null);
  const [nuevoMonto, setNuevoMonto] = useState('');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [nuevaMeta, setNuevaMeta] = useState({ name: '', target_amount: '' });
  
  // Estados para gastos e IA
  const [nuevoGasto, setNuevoGasto] = useState({ descripcion: '', monto: '' });
  const [consejoIA, setConsejoIA] = useState('');
  const [cargandoIA, setCargandoIA] = useState(false);

  useEffect(() => {
    fetchMetas();
    fetchGastos();
    const subscription = supabase.channel('cambios-finanzas')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'finances' }, () => fetchMetas())
      .subscribe();
    return () => { supabase.removeChannel(subscription); };
  }, []);

  const fetchMetas = async () => {
    const { data, error } = await supabase.from('finances').select('*').order('id');
    if (!error) setMetas(data || []);
  };

  const fetchGastos = async () => {
    const { data, error } = await supabase.from('expenses').select('*').order('created_at', { ascending: false }).limit(5);
    if (!error) setGastos(data || []);
  };

  const handleEliminarMeta = async (id) => {
    if (!window.confirm("¿Seguro que quieres eliminar esta meta?")) return;
    const { error } = await supabase.from('finances').delete().eq('id', id);
    if (!error) fetchMetas();
  };

  const handleActualizarMonto = async (id) => {
    const montoLimpio = nuevoMonto.toString().replace(',', '.');
    const monto = parseFloat(montoLimpio);
    if (isNaN(monto)) return alert("Ingresa un número válido");

    const { error } = await supabase.from('finances').update({ current_amount: monto }).eq('id', id);
    if (!error) {
      setEditando(null);
      fetchMetas();
    }
  };

  const handleAgregarMeta = async (e) => {
    e.preventDefault();
    if (!nuevaMeta.name || !nuevaMeta.target_amount) return;
    
    const { error } = await supabase.from('finances').insert([{ 
      name: nuevaMeta.name, 
      target_amount: parseFloat(nuevaMeta.target_amount.toString().replace(',', '.')),
      current_amount: 0
    }]);
    if (!error) {
      setNuevaMeta({ name: '', target_amount: '' });
      setMostrarForm(false);
      fetchMetas();
    }
  };

  const handleAgregarGasto = async (e) => {
    e.preventDefault();
    if (!nuevoGasto.descripcion || !nuevoGasto.monto) return;
    const monto = parseFloat(nuevoGasto.monto.replace(',', '.'));
    if (isNaN(monto)) return;

    const { error } = await supabase.from('expenses').insert([{ 
      description: nuevoGasto.descripcion, 
      amount: monto
    }]);
    
    if (!error) {
      setNuevoGasto({ descripcion: '', monto: '' });
      fetchGastos();
    }
  };

  // 🤖 CONEXIÓN REAL CON GEMINI IA
  const pedirConsejoIA = async () => {
    setCargandoIA(true);
    setConsejoIA('');
    
    try {
      const tasaReal = await obtenerTasaDolar(); 
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      
      // Preparamos el contexto para la IA
      const metasTexto = metas.map(m => `${m.name}: $${m.current_amount} de $${m.target_amount}`).join(', ');
      const gastosTexto = gastos.map(g => `${g.description} ($${g.amount})`).join(', ');
      
      const prompt = `Actúa como un asesor financiero experto viviendo en Venezuela. 
      Datos actuales: El dólar está a ${tasaReal.toFixed(2)} Bs.
      Mis metas de ahorro: ${metasTexto}.
      Mis últimos gastos: ${gastosTexto || 'Ninguno registrado'}.
      Mi ingreso mensual es de aproximadamente $270 (en bolívares) y ahorro $5 en Binance (USDT).
      Dame un consejo breve, directo y motivador de máximo 4 oraciones sobre dónde debería ahorrar o si es buena idea invertir en Binance. No uses formato markdown, solo texto plano.`;

      const respuesta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });

      const data = await respuesta.json();
      
      if (data.candidates && data.candidates[0].content.parts[0].text) {
        setConsejoIA(data.candidates[0].content.parts[0].text);
      } else {
        setConsejoIA("No pude analizar tus datos en este momento. Intenta de nuevo.");
      }
    } catch (error) {
      console.error("Error con Gemini:", error);
      setConsejoIA("Hubo un error conectando con la IA. Revisa tu API Key.");
    } finally {
      setCargandoIA(false);
    }
  };

  const getIcon = (name) => {
    if (name.toLowerCase().includes('carro')) return <Target size={16} />;
    if (name.toLowerCase().includes('samsung') || name.toLowerCase().includes('telefono')) return <Smartphone size={16} />;
    if (name.toLowerCase().includes('pc')) return <Monitor size={16} />;
    return <Wallet size={16} />;
  };

  const metasFiltradas = metas.filter(m => m.name !== 'Binance');
  const metaPrincipal = metasFiltradas.find(m => m.name.toLowerCase().includes('carro')) || metasFiltradas[0];
  
  const porcentaje = metaPrincipal && metaPrincipal.target_amount > 0 
    ? (metaPrincipal.current_amount / metaPrincipal.target_amount) * 100 
    : 0;

  const chartData = [{ name: 'Progreso', value: Math.min(porcentaje, 100), fill: 'url(#colorGradient)' }];

  return (
    <Widget className="col-span-1 md:col-span-2 lg:col-span-2 row-span-2 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -z-10"></div>

      <div className="flex justify-between items-start mb-4 z-10 relative">
        <div className="flex items-center gap-2">
          <Wallet className="text-blue-400" />
          <h2 className="text-lg font-semibold tracking-wide">Progreso y Gastos</h2>
        </div>
        <button onClick={() => setMostrarForm(!mostrarForm)} className="text-xs bg-blue-500/20 hover:bg-blue-500/40 text-blue-300 px-3 py-1.5 rounded-full border border-blue-500/30 flex items-center gap-1 transition-all">
          <Plus size={14} /> Nueva Meta
        </button>
      </div>

      {mostrarForm && (
        <form onSubmit={handleAgregarMeta} className="mb-6 bg-black/60 p-4 rounded-xl border border-blue-500/30 flex flex-wrap gap-3 relative z-10 backdrop-blur-md">
          <input type="text" placeholder="Nombre (Ej: Moto)" value={nuevaMeta.name} onChange={e => setNuevaMeta({...nuevaMeta, name: e.target.value})} className="bg-transparent border border-white/20 rounded-lg px-3 py-2 text-sm text-white flex-1 focus:outline-none focus:border-blue-500" />
          <input type="number" step="0.01" placeholder="Monto Meta ($)" value={nuevaMeta.target_amount} onChange={e => setNuevaMeta({...nuevaMeta, target_amount: e.target.value})} className="bg-transparent border border-white/20 rounded-lg px-3 py-2 text-sm text-white w-32 focus:outline-none focus:border-blue-500" />
          <button type="submit" className="bg-blue-500 hover:bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold flex items-center gap-2">
            <Check size={16}/> Agregar
          </button>
        </form>
      )}

      <div className="flex flex-col md:flex-row gap-6 items-center relative z-10 mb-6">
        {/* Gráfico Radial */}
        <div className="w-full md:w-1/3 h-48 relative flex items-center justify-center">
          {metasFiltradas.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart cx="50%" cy="50%" innerRadius="75%" outerRadius="100%" barSize={20} data={chartData} startAngle={90} endAngle={-270}>
                  <defs>
                    <linearGradient id="colorGradient" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                  <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                  <RadialBar background={{ fill: 'rgba(255,255,255,0.05)' }} dataKey="value" cornerRadius={10} />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="absolute flex flex-col items-center">
                <span className="text-2xl font-black text-white">{porcentaje.toFixed(1)}%</span>
                <span className="text-[10px] text-blue-300 uppercase tracking-widest">{metaPrincipal?.name}</span>
              </div>
            </>
          ) : <span className="text-gray-500 text-sm">Sin metas</span>}
        </div>

        {/* Tarjetas de Metas */}
        <div className="w-full md:w-2/3 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-48 overflow-y-auto pr-2">
          {metasFiltradas.map((meta) => (
            <div key={meta.id} className="bg-white/5 p-3 rounded-xl border border-white/10 relative group flex flex-col justify-between hover:bg-white/10 transition-colors">
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs text-gray-300 flex items-center gap-1">{getIcon(meta.name)} {meta.name}</p>
                <button onClick={() => handleEliminarMeta(meta.id)} className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300 transition-all p-1" title="Eliminar meta">
                  <Trash2 size={14} />
                </button>
              </div>
              
              {editando === meta.id ? (
                <div className="flex items-center gap-1">
                  <input type="number" step="0.01" value={nuevoMonto} onChange={(e) => setNuevoMonto(e.target.value)} className="w-full bg-black/60 border border-blue-500/50 rounded-lg px-2 py-1 text-white text-sm" autoFocus />
                  <button onClick={() => handleActualizarMonto(meta.id)} className="bg-green-500/20 text-green-400 p-1.5 rounded-lg"><Check size={14}/></button>
                  <button onClick={() => setEditando(null)} className="bg-red-500/20 text-red-400 p-1.5 rounded-lg"><X size={14}/></button>
                </div>
              ) : (
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-lg font-bold text-white">${meta.current_amount}</p>
                    <p className="text-[10px] text-gray-400">de ${meta.target_amount}</p>
                  </div>
                  <button onClick={() => { setEditando(meta.id); setNuevoMonto(meta.current_amount); }} className="opacity-0 group-hover:opacity-100 bg-blue-500/20 text-blue-300 p-1.5 rounded-lg hover:bg-blue-500/40"><Edit3 size={14} /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* SECCIÓN DE GASTOS E IA */}
      <div className="border-t border-white/10 pt-4 relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Formulario de Gastos */}
        <div>
          <h3 className="text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2"><TrendingDown size={16} className="text-red-400"/> Registrar Gasto</h3>
          <form onSubmit={handleAgregarGasto} className="flex gap-2 mb-2">
            <input type="text" placeholder="Ej: Comida, Internet..." value={nuevoGasto.descripcion} onChange={e => setNuevoGasto({...nuevoGasto, descripcion: e.target.value})} className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-red-500" />
            <input type="number" step="0.01" placeholder="$" value={nuevoGasto.monto} onChange={e => setNuevoGasto({...nuevoGasto, monto: e.target.value})} className="w-20 bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-red-500" />
            <button type="submit" className="bg-red-500/20 text-red-400 px-3 rounded-lg hover:bg-red-500/40"><Plus size={16}/></button>
          </form>
          <div className="space-y-1 max-h-24 overflow-y-auto">
            {gastos.map(g => (
              <div key={g.id} className="flex justify-between text-xs text-gray-400 bg-white/5 px-2 py-1 rounded">
                <span>{g.description}</span>
                <span className="text-red-300">-${g.amount}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Asesor IA */}
        <div className="bg-gradient-to-br from-indigo-900/40 to-purple-900/40 p-4 rounded-xl border border-indigo-500/30">
          <h3 className="text-sm font-semibold text-indigo-300 mb-2 flex items-center gap-2"><Bot size={16}/> Asesor Financiero IA</h3>
          {consejoIA ? (
            <p className="text-xs text-indigo-100 leading-relaxed italic">"{consejoIA}"</p>
          ) : (
            <div>
               <p className="text-[10px] text-gray-400 mb-2">La IA analizará tus metas, gastos y la tasa del dólar para darte un consejo real.</p>
               <button onClick={pedirConsejoIA} disabled={cargandoIA} className="w-full bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 py-2 rounded-lg text-xs font-bold transition-all border border-indigo-500/30 flex justify-center items-center gap-2">
                {cargandoIA ? 'Analizando datos...' : 'Pedir consejo a Gemini'}
              </button>
            </div>
          )}
        </div>
      </div>
    </Widget>
  );
}