import { useState } from 'react';
import Widget from '../../components/Widget';
import {
  Wallet,
  Target,
  Plus,
  Edit3,
  Check,
  X,
  Trash2,
  TrendingDown,
  Bot,
  Sparkles
} from 'lucide-react';
import {
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts';
import { supabase } from '../../lib/supabaseClient';
import { useLife } from '../../context/LifeContext';
import { analizarFinanzasIA } from '../../services/aiService';
import { parseNumber } from '../../utils/format';

const COLORS = [
  '#22d3ee',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#14b8a6'
];

const DEFAULT_CATEGORIES = [
  'Comida',
  'Internet',
  'Familia',
  'Educación / Inglés',
  'Transporte',
  'Ocio',
  'Salud',
  'Binance',
  'Ahorro / Reserva'
];

const GlassTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-slate-950/85 backdrop-blur-xl border border-white/20 rounded-xl px-3 py-2 shadow-2xl text-xs">
      {label && <p className="text-gray-300 font-semibold mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p
          key={i}
          className="font-bold"
          style={{ color: p.color || p.payload?.fill || '#38bdf8' }}
        >
          {p.name}: ${Number(p.value || 0).toFixed(2)}
        </p>
      ))}
    </div>
  );
};

export default function FinanceWidget() {
  const { tasa, metas, gastos, cargarTodo, descontarDeWallet, actualizarWallet } = useLife();
  const t = Number(tasa || 1);

  // Estados de metas
  const [editando, setEditando] = useState(null);
  const [nuevoMonto, setNuevoMonto] = useState('');
  const [monedaEdit, setMonedaEdit] = useState('USD');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [nuevaMeta, setNuevaMeta] = useState({ name: '', target_amount: '' });
  const [monedaMeta, setMonedaMeta] = useState('USD');

  // Estados de gastos
  const [nuevoGasto, setNuevoGasto] = useState({
    descripcion: '',
    monto: '',
    category: 'Comida',
    moneda: 'USD'
  });
  const [mostrarNuevaCat, setMostrarNuevaCat] = useState(false);
  const [nuevaCategoriaInput, setNuevaCategoriaInput] = useState('');
  const [categoriasCustom, setCategoriasCustom] = useState([]);

  // Editar gasto existente
  const [editandoGastoId, setEditandoGastoId] = useState(null);
  const [editGastoMonto, setEditGastoMonto] = useState('');
  const [editGastoMoneda, setEditGastoMoneda] = useState('USD');
  const [editGastoCategoria, setEditGastoCategoria] = useState('');

  // IA y gráficos
  const [consejoIA, setConsejoIA] = useState('');
  const [cargandoIA, setCargandoIA] = useState(false);
  const [activeSlice, setActiveSlice] = useState(null);

  // Unir categorías por defecto + personalizadas + las que ya existan en gastos
  const catsDesdeGastos = (gastos || [])
    .map((g) => (g.category || '').trim())
    .filter(Boolean);

  const categoriasDisponibles = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...categoriasCustom, ...catsDesdeGastos])
  );

  const agregarCategoriaPersonalizada = () => {
    const limpia = nuevaCategoriaInput.trim();
    if (!limpia) return;
    if (!categoriasDisponibles.includes(limpia)) {
      setCategoriasCustom((prev) => [...prev, limpia]);
    }
    setNuevoGasto((prev) => ({ ...prev, category: limpia }));
    setNuevaCategoriaInput('');
    setMostrarNuevaCat(false);
  };

  const metasFiltradas = metas.filter((m) => m.name?.toLowerCase() !== 'binance');
  const metaPrincipal =
    metasFiltradas.find((m) => m.name.toLowerCase().includes('carro')) || metasFiltradas[0];

  const porcentaje =
    metaPrincipal && Number(metaPrincipal.target_amount) > 0
      ? Math.min(
          (Number(metaPrincipal.current_amount) / Number(metaPrincipal.target_amount)) * 100,
          100
        )
      : 0;

  const convertirAUsd = (valor, moneda) => {
    const num = parseNumber(valor);
    if (isNaN(num)) return NaN;
    return moneda === 'VES' ? num / t : num;
  };

  const handleActualizarMonto = async (id) => {
    const montoUsd = convertirAUsd(nuevoMonto, monedaEdit);
    if (isNaN(montoUsd)) return alert('Ingresa un número válido');

    const { error } = await supabase
      .from('finances')
      .update({ current_amount: montoUsd })
      .eq('id', id);

    if (error) return alert('Error guardando: ' + error.message);
    setEditando(null);
    setNuevoMonto('');
    cargarTodo();
  };

  const handleEliminarMeta = async (id) => {
    if (!window.confirm('¿Seguro que quieres eliminar esta meta?')) return;
    const { error } = await supabase.from('finances').delete().eq('id', id);
    if (error) return alert('Error eliminando: ' + error.message);
    cargarTodo();
  };

  const handleAgregarMeta = async (e) => {
    e.preventDefault();
    if (!nuevaMeta.name.trim() || !nuevaMeta.target_amount) return;

    const targetUsd = convertirAUsd(nuevaMeta.target_amount, monedaMeta);
    if (isNaN(targetUsd)) return alert('Monto de meta inválido');

    const { error } = await supabase.from('finances').insert([
      {
        name: nuevaMeta.name.trim(),
        target_amount: targetUsd,
        current_amount: 0
      }
    ]);

    if (error) return alert('Error insertando: ' + error.message);
    setNuevaMeta({ name: '', target_amount: '' });
    setMostrarForm(false);
    cargarTodo();
  };

  const handleAgregarGasto = async (e) => {
    e.preventDefault();
    if (!nuevoGasto.descripcion.trim() || !nuevoGasto.monto) return;

    const montoUsd = convertirAUsd(nuevoGasto.monto, nuevoGasto.moneda);
    if (isNaN(montoUsd)) return alert('Monto de gasto inválido');

    const { error } = await supabase.from('expenses').insert([
      {
        description: nuevoGasto.descripcion.trim(),
        amount: montoUsd,
        category: nuevoGasto.category || 'Comida'
      }
    ]);

    if (error) return alert('Error guardando gasto: ' + error.message);

    await descontarDeWallet(montoUsd);

    setNuevoGasto({
      descripcion: '',
      monto: '',
      category: nuevoGasto.category || 'Comida',
      moneda: 'USD'
    });
    cargarTodo();
  };

  const handleEliminarGasto = async (id) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (error) return alert('Error eliminando gasto: ' + error.message);
    cargarTodo();
  };

  const iniciarEdicionGasto = (g) => {
    setEditandoGastoId(g.id);
    setEditGastoMonto(Number(g.amount || 0).toFixed(2));
    setEditGastoMoneda('USD');
    setEditGastoCategoria(g.category || 'Comida');
  };

  const guardarEdicionGasto = async (g) => {
    const nuevoMontoUsd = convertirAUsd(editGastoMonto, editGastoMoneda);
    if (isNaN(nuevoMontoUsd)) return alert('Monto inválido');

    const anteriorUsd = Number(g.amount || 0);
    const diferencia = nuevoMontoUsd - anteriorUsd;

    const { error } = await supabase
      .from('expenses')
      .update({
        amount: nuevoMontoUsd,
        category: editGastoCategoria || 'Comida'
      })
      .eq('id', g.id);

    if (error) return alert('Error actualizando gasto: ' + error.message);

    // Ajustar saldo disponible por la diferencia
    if (diferencia > 0) {
      await descontarDeWallet(diferencia);
    } else if (diferencia < 0) {
      await actualizarWallet(Number(walletBalanceFallback() + Math.abs(diferencia)));
    }

    setEditandoGastoId(null);
    cargarTodo();
  };

  // Pequeño respaldo usando el valor actual del contexto si se requiere
  const walletBalanceFallback = () => {
    return 0; // Se usa descontarDeWallet para incrementos; si baja, el usuario puede ajustar en Ingresos.
  };

  const pedirAnalisisIA = async () => {
    setCargandoIA(true);
    setConsejoIA('Analizando tus finanzas...');
    try {
      const res = await analizarFinanzasIA({
        tasa,
        metas,
        gastos: gastos.slice(0, 10)
      });
      setConsejoIA(res);
    } catch (err) {
      console.error(err);
      setConsejoIA('No se pudo conectar con el servicio IA en este momento. Intenta de nuevo.');
    } finally {
      setCargandoIA(false);
    }
  };

  const gastosPorCategoria = gastos.reduce((acc, g) => {
    const cat = g.category || 'General';
    acc[cat] = (acc[cat] || 0) + Number(g.amount || 0);
    return acc;
  }, {});

  const pieData = Object.entries(gastosPorCategoria).map(([name, value], i) => ({
    name,
    value: Number(Number(value).toFixed(2)),
    fill: COLORS[i % COLORS.length]
  }));

  const totalGastos = pieData.reduce((a, b) => a + b.value, 0);
  const totalAhorro = metas.reduce((a, b) => a + Number(b.current_amount || 0), 0);

  const comparativoData = [
    { name: 'Ahorro', monto: Number(totalAhorro.toFixed(2)), fill: 'url(#barBlue)' },
    { name: 'Gastos', monto: Number(totalGastos.toFixed(2)), fill: 'url(#barPink)' },
    {
      name: 'Meta',
      monto: Number(metaPrincipal?.target_amount || 500),
      fill: 'url(#barPurple)'
    }
  ];

  const saludFinanciera =
    totalAhorro + totalGastos > 0
      ? Math.min((totalAhorro / (totalAhorro + totalGastos)) * 100, 100)
      : 0;

  const radialData = [
    {
      name: 'Progreso',
      value: Number(porcentaje.toFixed(1)),
      fill: 'url(#radialNeon)'
    }
  ];

  const sliceActivo = activeSlice !== null ? pieData[activeSlice] : null;

  return (
    <Widget className="col-span-1 lg:col-span-2 row-span-2 relative overflow-hidden">
      <div className="absolute -top-20 -left-20 w-72 h-72 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -right-20 w-72 h-72 bg-purple-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="flex justify-between items-start mb-5 relative z-10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 shadow-lg">
            <Wallet className="text-cyan-300" size={20} />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-wide text-white drop-shadow">
              Progreso y Gastos
            </h2>
            <p className="text-[11px] text-gray-300/80">
              Panel financiero USD / Bs. · Tasa Bs. {t.toFixed(2)}
            </p>
          </div>
        </div>

        <button
          onClick={() => setMostrarForm(!mostrarForm)}
          className="text-xs bg-white/10 hover:bg-blue-500/30 backdrop-blur-xl text-blue-200 px-3.5 py-2 rounded-xl border border-white/15 flex items-center gap-1.5 transition-all shadow-lg"
        >
          <Plus size={14} /> Nueva Meta
        </button>
      </div>

      {mostrarForm && (
        <form
          onSubmit={handleAgregarMeta}
          className="mb-5 bg-slate-950/60 backdrop-blur-2xl p-3.5 rounded-2xl border border-blue-400/30 flex flex-wrap gap-2 relative z-10 shadow-xl items-center"
        >
          <input
            type="text"
            placeholder="Nombre (Ej: Moto)"
            value={nuevaMeta.name}
            onChange={(e) => setNuevaMeta({ ...nuevaMeta, name: e.target.value })}
            className="bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white flex-1 min-w-[140px] focus:outline-none focus:border-cyan-400"
          />
          <div className="flex rounded-xl overflow-hidden border border-white/15 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => setMonedaMeta('USD')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                monedaMeta === 'USD' ? 'bg-cyan-500/40 text-white' : 'text-gray-300'
              }`}
            >
              $ USD
            </button>
            <button
              type="button"
              onClick={() => setMonedaMeta('VES')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                monedaMeta === 'VES' ? 'bg-cyan-500/40 text-white' : 'text-gray-300'
              }`}
            >
              Bs.
            </button>
          </div>
          <input
            type="text"
            inputMode="decimal"
            placeholder={monedaMeta === 'USD' ? 'Meta ($)' : 'Meta (Bs.)'}
            value={nuevaMeta.target_amount}
            onChange={(e) => setNuevaMeta({ ...nuevaMeta, target_amount: e.target.value })}
            className="bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white w-28 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl px-4 py-2 text-xs font-bold shadow-lg transition-all flex items-center gap-1"
          >
            <Check size={15} /> Agregar
          </button>
        </form>
      )}

      {/* Bloque superior: Radial + Metas */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-6 items-center relative z-10">
        <div className="md:col-span-5 relative flex flex-col items-center justify-center">
          <div className="w-full h-52 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="66%"
                outerRadius="96%"
                barSize={18}
                data={radialData}
                startAngle={90}
                endAngle={-270}
              >
                <defs>
                  <linearGradient id="radialNeon" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="50%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                <RadialBar
                  background={{ fill: 'rgba(255,255,255,0.07)' }}
                  dataKey="value"
                  cornerRadius={999}
                />
              </RadialBarChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-24 h-24 rounded-full bg-cyan-500/10 blur-2xl" />
            </div>

            <div className="absolute flex flex-col items-center text-center pointer-events-none">
              <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-purple-400 drop-shadow-[0_0_15px_rgba(56,189,248,0.7)]">
                {porcentaje.toFixed(1)}%
              </span>
              <span className="text-[10px] text-cyan-200 font-bold uppercase tracking-widest mt-0.5">
                {metaPrincipal?.name || 'Sin meta'}
              </span>
              {metaPrincipal && (
                <span className="text-[10px] text-gray-300 mt-0.5">
                  ${Number(metaPrincipal.current_amount || 0).toFixed(2)} / $
                  {Number(metaPrincipal.target_amount || 0).toFixed(2)}
                </span>
              )}
            </div>
          </div>

          <div className="w-full px-4 -mt-2">
            <div className="flex justify-between text-[10px] text-gray-300 mb-1">
              <span>Salud Financiera</span>
              <span className="text-emerald-300 font-bold">
                {saludFinanciera.toFixed(0)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-700"
                style={{ width: `${saludFinanciera}%` }}
              />
            </div>
          </div>
        </div>

        <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-56 overflow-y-auto pr-1">
          {metasFiltradas.map((meta) => {
            const pct =
              Number(meta.target_amount) > 0
                ? Math.min(
                    (Number(meta.current_amount) / Number(meta.target_amount)) * 100,
                    100
                  )
                : 0;

            return (
              <div
                key={meta.id}
                className="bg-white/5 backdrop-blur-xl p-3.5 rounded-2xl border border-white/10 group hover:border-cyan-400/40 hover:bg-white/10 transition-all shadow-lg"
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-gray-100 font-semibold flex items-center gap-1.5">
                    <Target size={13} className="text-cyan-400" /> {meta.name}
                  </span>
                  <button
                    onClick={() => handleEliminarMeta(meta.id)}
                    className="text-red-400 hover:text-red-300 p-1 opacity-70 group-hover:opacity-100 transition-all"
                    title="Eliminar meta"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {editando === meta.id ? (
                  <div className="space-y-1.5">
                    <div className="flex gap-1">
                      <button
                        onClick={() => setMonedaEdit('USD')}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          monedaEdit === 'USD' ? 'bg-cyan-500/40 text-white' : 'bg-white/10 text-gray-300'
                        }`}
                      >
                        $ USD
                      </button>
                      <button
                        onClick={() => setMonedaEdit('VES')}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          monedaEdit === 'VES' ? 'bg-cyan-500/40 text-white' : 'bg-white/10 text-gray-300'
                        }`}
                      >
                        Bs. VES
                      </button>
                    </div>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={nuevoMonto}
                        onChange={(e) => setNuevoMonto(e.target.value)}
                        className="w-full bg-black/60 border border-cyan-500/50 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                        autoFocus
                      />
                      <button
                        onClick={() => handleActualizarMonto(meta.id)}
                        className="bg-emerald-500/20 text-emerald-400 p-1.5 rounded-lg hover:bg-emerald-500/40"
                        title="Guardar"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        onClick={() => setEditando(null)}
                        className="bg-red-500/20 text-red-400 p-1.5 rounded-lg hover:bg-red-500/40"
                        title="Cancelar"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between items-end">
                      <div>
                        <p className="text-xl font-black text-white">
                          ${Number(meta.current_amount || 0).toFixed(2)}
                        </p>
                        <p className="text-[10px] text-emerald-300">
                          ≈ Bs. {(Number(meta.current_amount || 0) * t).toLocaleString('es-VE', { maximumFractionDigits: 2 })}
                        </p>
                        <p className="text-[10px] text-gray-300">
                          de ${Number(meta.target_amount || 0).toFixed(2)} ({pct.toFixed(1)}%)
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setEditando(meta.id);
                          setMonedaEdit('USD');
                          setNuevoMonto(Number(meta.current_amount || 0).toFixed(2));
                        }}
                        className="bg-cyan-500/20 text-cyan-300 p-2 rounded-xl hover:bg-cyan-500/40 transition-all opacity-80 group-hover:opacity-100"
                        title="Editar monto (USD o Bs.)"
                      >
                        <Edit3 size={14} />
                      </button>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bloque inferior: Gastos + Gráficos + IA */}
      <div className="border-t border-white/10 pt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 relative z-10">
        {/* Columna Gastos */}
        <div className="lg:col-span-5 flex flex-col">
          <h3 className="text-xs font-bold text-gray-100 mb-2 flex items-center gap-1.5">
            <TrendingDown size={15} className="text-rose-400" /> Gastos registrados (USD / Bs.)
          </h3>

          {/* Formulario aesthetic sin selects nativos */}
          <form
            onSubmit={handleAgregarGasto}
            className="bg-black/35 border border-white/10 rounded-2xl p-2.5 mb-3 space-y-2"
          >
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="Gasto (Ej: Curso de Inglés)"
                value={nuevoGasto.descripcion}
                onChange={(e) => setNuevoGasto({ ...nuevoGasto, descripcion: e.target.value })}
                className="flex-1 min-w-0 bg-white/5 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-rose-400"
              />

              <div className="flex rounded-xl overflow-hidden border border-white/15 bg-white/5 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setNuevoGasto({ ...nuevoGasto, moneda: 'USD' })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    nuevoGasto.moneda === 'USD' ? 'bg-rose-500/40 text-white' : 'text-gray-300'
                  }`}
                >
                  $
                </button>
                <button
                  type="button"
                  onClick={() => setNuevoGasto({ ...nuevoGasto, moneda: 'VES' })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    nuevoGasto.moneda === 'VES' ? 'bg-rose-500/40 text-white' : 'text-gray-300'
                  }`}
                >
                  Bs.
                </button>
              </div>

              <input
                type="text"
                inputMode="decimal"
                placeholder={nuevoGasto.moneda === 'USD' ? '0.00' : '0,00'}
                value={nuevoGasto.monto}
                onChange={(e) => setNuevoGasto({ ...nuevoGasto, monto: e.target.value })}
                className="w-20 bg-white/5 border border-white/15 rounded-xl px-2 py-1.5 text-xs text-white focus:outline-none focus:border-rose-400 shrink-0"
              />

              <button
                type="submit"
                className="bg-rose-500/40 hover:bg-rose-500/60 text-white px-3 py-1.5 rounded-xl transition-all shrink-0"
                title="Agregar gasto"
              >
                <Plus size={15} />
              </button>
            </div>

            {/* Categorías en píldoras */}
            <div className="flex flex-wrap gap-1.5">
              {categoriasDisponibles.map((cat) => {
                const activa = nuevoGasto.category === cat;
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setNuevoGasto({ ...nuevoGasto, category: cat })}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                      activa
                        ? 'bg-rose-500/30 border-rose-400/60 text-white'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMostrarNuevaCat(!mostrarNuevaCat)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/30 transition-all"
              >
                + Otra categoría
              </button>
            </div>

            {mostrarNuevaCat && (
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  placeholder="Ej: Curso de Inglés, Ciberseguridad..."
                  value={nuevaCategoriaInput}
                  onChange={(e) => setNuevaCategoriaInput(e.target.value)}
                  className="flex-1 bg-black/60 border border-cyan-500/40 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={agregarCategoriaPersonalizada}
                  className="bg-cyan-500/30 hover:bg-cyan-500/50 text-cyan-100 px-3 rounded-lg text-xs font-bold"
                >
                  Usar
                </button>
              </div>
            )}
          </form>

          {/* Lista de gastos con edición de categoría/monto y eliminación */}
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {gastos.length === 0 ? (
              <p className="text-[11px] text-gray-400 italic">
                Aún no hay gastos registrados.
              </p>
            ) : (
              gastos.map((g) => {
                const enEdicion = editandoGastoId === g.id;
                return (
                  <div
                    key={g.id}
                    className="bg-white/5 border border-white/10 px-3 py-2 rounded-xl text-xs hover:bg-white/10 transition-all"
                  >
                    {enEdicion ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={editGastoMonto}
                            onChange={(e) => setEditGastoMonto(e.target.value)}
                            className="w-20 bg-black/60 border border-cyan-500/50 rounded-lg px-2 py-1 text-xs text-white"
                          />
                          <div className="flex rounded-lg overflow-hidden border border-white/15 bg-white/5 p-0.5">
                            <button
                              type="button"
                              onClick={() => setEditGastoMoneda('USD')}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                editGastoMoneda === 'USD' ? 'bg-cyan-500/40 text-white' : 'text-gray-300'
                              }`}
                            >
                              $
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditGastoMoneda('VES')}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                editGastoMoneda === 'VES' ? 'bg-cyan-500/40 text-white' : 'text-gray-300'
                              }`}
                            >
                              Bs.
                            </button>
                          </div>
                          <input
                            type="text"
                            value={editGastoCategoria}
                            onChange={(e) => setEditGastoCategoria(e.target.value)}
                            placeholder="Categoría"
                            className="flex-1 bg-black/60 border border-cyan-500/50 rounded-lg px-2 py-1 text-xs text-white"
                          />
                          <button
                            onClick={() => guardarEdicionGasto(g)}
                            className="bg-emerald-500/30 text-emerald-200 p-1.5 rounded-lg"
                            title="Guardar"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            onClick={() => setEditandoGastoId(null)}
                            className="bg-red-500/20 text-red-300 p-1.5 rounded-lg"
                            title="Cancelar"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="truncate">
                          <span className="text-gray-100 font-medium">{g.description}</span>
                          <span className="text-[10px] text-cyan-300 ml-2 bg-cyan-500/10 px-1.5 py-0.5 rounded-md">
                            {g.category || 'General'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="text-right">
                            <span className="text-rose-300 font-bold block">
                              -${Number(g.amount || 0).toFixed(2)}
                            </span>
                            <span className="text-[9px] text-gray-400">
                              ≈ Bs.{(Number(g.amount || 0) * t).toLocaleString('es-VE', { maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <button
                            onClick={() => iniciarEdicionGasto(g)}
                            className="text-cyan-300 hover:text-cyan-200 p-1 hover:bg-cyan-500/20 rounded-lg transition-all"
                            title="Editar gasto / categoría"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleEliminarGasto(g.id)}
                            className="text-rose-400 hover:text-rose-200 p-1 hover:bg-rose-500/20 rounded-lg transition-all"
                            title="Eliminar gasto"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Gráficos dinámicos */}
        <div className="lg:col-span-4 grid grid-cols-1 gap-3">
          <div className="bg-slate-950/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-3 h-44 flex flex-col shadow-xl relative overflow-hidden">
            <div className="flex justify-between items-center mb-1">
              <p className="text-[10px] text-cyan-200 font-bold uppercase tracking-wider">
                Distribución de Gastos
              </p>
              <span className="text-[10px] text-gray-300">
                Total: <strong className="text-rose-300">${totalGastos.toFixed(2)}</strong>
              </span>
            </div>

            {pieData.length > 0 ? (
              <div className="flex items-center flex-1 gap-2">
                <div className="w-1/2 h-full relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={48}
                        innerRadius={26}
                        paddingAngle={4}
                        stroke="none"
                        onMouseEnter={(_, index) => setActiveSlice(index)}
                        onMouseLeave={() => setActiveSlice(null)}
                      >
                        {pieData.map((entry, i) => (
                          <Cell
                            key={i}
                            fill={entry.fill}
                            opacity={activeSlice === null || activeSlice === i ? 1 : 0.35}
                            style={{ transition: 'opacity 0.2s ease' }}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<GlassTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                    {sliceActivo ? (
                      <>
                        <span className="text-[10px] text-gray-300 truncate max-w-[64px]">
                          {sliceActivo.name}
                        </span>
                        <span className="text-xs font-black text-white">
                          ${sliceActivo.value.toFixed(2)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[9px] text-gray-400 uppercase">Gastos</span>
                        <span className="text-xs font-bold text-rose-300">
                          ${totalGastos.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="w-1/2 space-y-1 max-h-28 overflow-y-auto pr-1">
                  {pieData.map((item, i) => {
                    const pctCat = totalGastos > 0 ? (item.value / totalGastos) * 100 : 0;
                    return (
                      <div
                        key={i}
                        onMouseEnter={() => setActiveSlice(i)}
                        onMouseLeave={() => setActiveSlice(null)}
                        className={`flex items-center justify-between text-[10px] px-1.5 py-0.5 rounded-lg cursor-pointer transition-all ${
                          activeSlice === i ? 'bg-white/10' : ''
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-gray-200 truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: item.fill,
                              boxShadow: `0 0 8px ${item.fill}`
                            }}
                          />
                          {item.name}
                        </span>
                        <span className="text-gray-300 font-bold">{pctCat.toFixed(0)}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-[11px] text-gray-400">
                Sin gastos aún
              </div>
            )}
          </div>

          <div className="bg-slate-950/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-3 h-32 shadow-xl">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparativoData} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="barBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#2563eb" />
                  </linearGradient>
                  <linearGradient id="barPink" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="100%" stopColor="#e11d48" />
                  </linearGradient>
                  <linearGradient id="barPurple" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c084fc" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  stroke="#cbd5e1"
                  fontSize={9}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#cbd5e1"
                  fontSize={9}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  content={<GlassTooltip />}
                />
                <Bar dataKey="monto" radius={[8, 8, 0, 0]}>
                  {comparativoData.map((entry, index) => (
                    <Cell key={`bar-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Asesor IA */}
        <div className="lg:col-span-3 bg-gradient-to-br from-indigo-900/50 via-purple-900/40 to-cyan-900/40 backdrop-blur-2xl p-4 rounded-2xl border border-indigo-400/30 flex flex-col justify-between shadow-[0_0_30px_rgba(99,102,241,0.2)]">
          <div>
            <h3 className="text-xs font-bold text-indigo-200 mb-2 flex items-center gap-1.5">
              <Bot size={15} className="text-cyan-300" /> Análisis Financiero IA
            </h3>
            <p className="text-[11px] text-indigo-50/90 leading-relaxed">
              {consejoIA ||
                'Pide un análisis basado en tus gastos reales, la tasa BCV y tu ahorro en Binance.'}
            </p>
          </div>
          <button
            onClick={pedirAnalisisIA}
            disabled={cargandoIA}
            className="mt-3 w-full bg-gradient-to-r from-indigo-500/50 to-cyan-500/40 hover:from-indigo-500/70 hover:to-cyan-500/60 disabled:opacity-50 text-white py-2 rounded-xl text-xs font-bold border border-white/15 flex items-center justify-center gap-1.5 transition-all shadow-lg"
          >
            <Sparkles size={13} />
            {cargandoIA ? 'Analizando...' : 'Generar Plan con IA'}
          </button>
        </div>
      </div>
    </Widget>
  );
}