import { useState } from 'react';
import Widget from '../../components/Widget';
import {
  DollarSign,
  CalendarClock,
  CheckCircle2,
  Circle,
  Sparkles,
  Edit3,
  Check,
  X,
  Wallet,
  ArrowRightCircle,
  TrendingUp,
  Coins,
  Link2,
  PieChart as PieIcon
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { supabase } from '../../lib/supabaseClient';
import { useLife, DEFAULT_INCOMES, DEFAULT_BUDGET } from '../../context/LifeContext';
import { organizarIngresosIA } from '../../services/aiService';
import { parseNumber } from '../../utils/format';

const COLOR_LIST = ['#38bdf8', '#f59e0b', '#a855f7', '#10b981'];

export default function IncomeWidget() {
  const {
    tasa,
    metas,
    gastos,
    incomes,
    budgetPlan,
    walletBalance,
    cargarTodo,
    actualizarWallet,
    descontarDeWallet
  } = useLife();

  const t = Number(tasa || 1);
  const [cargandoIA, setCargandoIA] = useState(false);
  const [consejo, setConsejo] = useState('');
  const [tipsPagos, setTipsPagos] = useState([]);
  const [editandoWallet, setEditandoWallet] = useState(false);
  const [nuevoWallet, setNuevoWallet] = useState('');
  const [monedaWallet, setMonedaWallet] = useState('USD');
  const [vistaDivision, setVistaDivision] = useState('actual'); // 'actual' | 'mensual'
  const [monedaVista, setMonedaVista] = useState('USD');
  const [activeBudget, setActiveBudget] = useState(null);
  const [aplicandoIdx, setAplicandoIdx] = useState(null);

  // Deduplicar categorías (máximo 4 únicas)
  const rawBudget = budgetPlan && budgetPlan.length > 0 ? budgetPlan : DEFAULT_BUDGET;
  const seenCats = new Set();
  const listaBudget = rawBudget
    .filter((b) => {
      const key = (b.category || '').toLowerCase().trim();
      if (!key || seenCats.has(key)) return false;
      seenCats.add(key);
      return true;
    })
    .slice(0, 4);

  const listaIncomes = incomes && incomes.length > 0 ? incomes : DEFAULT_INCOMES;

  const totalMes = listaIncomes.reduce((a, b) => a + Number(b.amount || 0), 0);
  const totalRecibido = listaIncomes
    .filter((i) => i.received)
    .reduce((a, b) => a + Number(b.amount || 0), 0);

  // ===== VINCULACIÓN CON GASTOS Y AHORROS =====
  const totalGastos = gastos.reduce((a, g) => a + Number(g.amount || 0), 0);
  const internetGastado = gastos
    .filter(
      (g) =>
        (g.category || '').toLowerCase().includes('internet') ||
        (g.description || '').toLowerCase().includes('internet')
    )
    .reduce((a, g) => a + Number(g.amount || 0), 0);
  const otrosGastos = Math.max(0, totalGastos - internetGastado);

  const binanceMetaObj = metas.find((m) => m.name?.toLowerCase() === 'binance');
  const binanceAhorrado = Number(binanceMetaObj?.current_amount || 0);

  const otrasMetas = metas.filter((m) => m.name?.toLowerCase() !== 'binance');
  const metasAhorrado = otrasMetas.reduce((a, m) => a + Number(m.current_amount || 0), 0);
  const metasObjetivo = otrasMetas.reduce((a, m) => a + Number(m.target_amount || 0), 0);

  const totalAhorroReal = binanceAhorrado + metasAhorrado;

  const handleToggleRecibido = async (item) => {
    const monto = Number(item.amount || 0);
    if (!item.received) {
      const nuevoSaldo = Number(walletBalance || 0) + monto;
      await actualizarWallet(nuevoSaldo);
      if (item.id) {
        await supabase.from('incomes').update({ received: true }).eq('id', item.id);
      } else {
        await supabase.from('incomes').insert([{ ...item, received: true }]);
      }
      alert(
        `✅ Pago "${item.label}" recibido: +$${monto.toFixed(2)} (≈ Bs. ${(monto * t).toLocaleString(
          'es-VE',
          { maximumFractionDigits: 2 }
        )}).\nNuevo saldo disponible: $${nuevoSaldo.toFixed(2)}`
      );
    } else {
      const nuevoSaldo = Math.max(0, Number(walletBalance || 0) - monto);
      await actualizarWallet(nuevoSaldo);
      if (item.id) {
        await supabase.from('incomes').update({ received: false }).eq('id', item.id);
      }
      alert(
        `↩️ Pago "${item.label}" marcado como no recibido: -$${monto.toFixed(
          2
        )}.\nSaldo actualizado: $${nuevoSaldo.toFixed(2)}`
      );
    }
    cargarTodo();
  };

  // Convierte el monto del input automáticamente al alternar moneda
  const cambiarMonedaWallet = (nuevaMoneda) => {
    if (nuevaMoneda === monedaWallet) return;
    if (nuevaMoneda === 'VES') {
      setNuevoWallet((Number(walletBalance || 0) * t).toFixed(2));
    } else {
      setNuevoWallet(Number(walletBalance || 0).toFixed(2));
    }
    setMonedaWallet(nuevaMoneda);
  };

  const guardarWallet = async () => {
    const valor = parseNumber(nuevoWallet);
    if (isNaN(valor)) return alert('Monto inválido');

    const usdFinal = monedaWallet === 'VES' ? valor / t : valor;
    await actualizarWallet(usdFinal);
    setEditandoWallet(false);
    setNuevoWallet('');
  };

  const organizarConIA = async () => {
    setCargandoIA(true);
    try {
      const res = await organizarIngresosIA({
        tasa: t,
        walletBalance,
        totalMes,
        incomes: listaIncomes,
        metas,
        gastos
      });

      setConsejo(res.reply || 'Presupuesto actualizado.');
      setTipsPagos(res.payment_advice || []);

      if (Array.isArray(res.budget) && res.budget.length > 0) {
        await supabase.from('budget_plan').delete().neq('id', 0);

        const actualMap = {};
        if (Array.isArray(res.actual_budget)) {
          res.actual_budget.forEach((ab) => {
            actualMap[(ab.category || '').toLowerCase()] = Number(ab.amount || 0);
          });
        }

        await supabase.from('budget_plan').insert(
          res.budget.map((b, i) => {
            const key = (b.category || '').toLowerCase();
            const currentAmt =
              actualMap[key] !== undefined
                ? actualMap[key]
                : Number(
                    ((Number(walletBalance || 0) * Number(b.percentage || 0)) / 100).toFixed(2)
                  );

            return {
              category: b.category,
              percentage: Number(b.percentage || 0),
              amount: Number(b.amount || 0),
              current_amount: currentAmt,
              advice: b.advice || '',
              color: b.color || COLOR_LIST[i % COLOR_LIST.length],
              target_module: b.target_module || 'expenses'
            };
          })
        );
        cargarTodo();
      }
    } catch (err) {
      console.error(err);
      setConsejo('No se pudo conectar con la IA; se mantiene la división actual.');
    } finally {
      setCargandoIA(false);
    }
  };

  const aplicarCategoria = async (b, index) => {
    const montoUsd = Number(b.montoBase || 0);
    if (montoUsd <= 0) return;

    if (walletBalance < montoUsd) {
      const seguir = window.confirm(
        `Tu saldo disponible ($${Number(walletBalance || 0).toFixed(2)}) es menor a $${montoUsd.toFixed(
          2
        )}. ¿Aplicar de todas formas y dejar saldo en $0?`
      );
      if (!seguir) return;
    }

    setAplicandoIdx(index);
    try {
      const catLower = (b.category || '').toLowerCase();

      if (catLower.includes('gasto') || catLower.includes('familia')) {
        await supabase.from('expenses').insert([
          {
            description: `Presupuesto: ${b.category}`,
            amount: montoUsd,
            category: 'Familia'
          }
        ]);
      } else if (catLower.includes('binance') || catLower.includes('usdt')) {
        if (binanceMetaObj) {
          await supabase
            .from('finances')
            .update({ current_amount: Number(binanceMetaObj.current_amount || 0) + montoUsd })
            .eq('id', binanceMetaObj.id);
        } else {
          await supabase.from('finances').insert([
            { name: 'Binance', target_amount: 0, current_amount: montoUsd }
          ]);
        }
        const { data: bpRows } = await supabase
          .from('binance_plan')
          .select('*')
          .order('day_of_month');
        if (bpRows && bpRows.length > 0) {
          const pendiente = bpRows.find((x) => !x.completed) || bpRows[0];
          const nuevoSaved = Number(pendiente.saved_usd || 0) + montoUsd;
          await supabase
            .from('binance_plan')
            .update({
              saved_usd: nuevoSaved,
              completed: nuevoSaved >= Number(pendiente.target_usd || 5)
            })
            .eq('id', pendiente.id);
        }
      } else if (catLower.includes('meta') || catLower.includes('estudio')) {
        const metaCarro =
          otrasMetas.find((m) => m.name?.toLowerCase().includes('carro')) || otrasMetas[0];
        if (metaCarro) {
          await supabase
            .from('finances')
            .update({ current_amount: Number(metaCarro.current_amount || 0) + montoUsd })
            .eq('id', metaCarro.id);
        } else {
          await supabase.from('finances').insert([
            { name: 'Carro', target_amount: 500, current_amount: montoUsd }
          ]);
        }
      } else {
        const metaReserva = otrasMetas.find((m) => m.name?.toLowerCase().includes('reserva'));
        if (metaReserva) {
          await supabase
            .from('finances')
            .update({ current_amount: Number(metaReserva.current_amount || 0) + montoUsd })
            .eq('id', metaReserva.id);
        } else {
          await supabase.from('finances').insert([
            { name: 'Reserva', target_amount: 100, current_amount: montoUsd }
          ]);
        }
      }

      await descontarDeWallet(montoUsd);
      await cargarTodo();
      alert(
        `✅ Aplicados $${montoUsd.toFixed(2)} a "${b.category}" y descontados de tu saldo disponible.`
      );
    } catch (err) {
      console.error(err);
      alert('Error aplicando categoría: ' + err.message);
    } finally {
      setAplicandoIdx(null);
    }
  };

  const baseDivision = vistaDivision === 'actual' ? Number(walletBalance || 0) : totalMes;

  const divisionItems = listaBudget.map((b, i) => {
    const pct = Number(b.percentage || 0);
    const color = b.color || COLOR_LIST[i % COLOR_LIST.length];

    let montoBase;
    if (vistaDivision === 'actual') {
      const guardadoActual = Number(b.current_amount || 0);
      montoBase =
        guardadoActual > 0
          ? guardadoActual
          : Number(((Number(walletBalance || 0) * pct) / 100).toFixed(2));
    } else {
      const guardadoMensual = Number(b.amount || 0);
      montoBase =
        guardadoMensual > 0
          ? guardadoMensual
          : Number(((totalMes * pct) / 100).toFixed(2));
    }

    let realEjecutado = 0;
    let detalleReal = '';
    const catLower = (b.category || '').toLowerCase();

    if (catLower.includes('gasto') || catLower.includes('familia')) {
      realEjecutado = totalGastos;
      detalleReal = `Internet: $${internetGastado.toFixed(2)} · Otros: $${otrosGastos.toFixed(2)}`;
    } else if (catLower.includes('binance') || catLower.includes('usdt')) {
      realEjecutado = binanceAhorrado;
      detalleReal = `En Binance USDT: $${binanceAhorrado.toFixed(2)}`;
    } else if (catLower.includes('meta') || catLower.includes('estudio')) {
      realEjecutado = metasAhorrado;
      detalleReal = `Ahorrado en metas: $${metasAhorrado.toFixed(2)} / $${metasObjetivo.toFixed(2)}`;
    } else {
      realEjecutado = 0;
      detalleReal = 'Colchón disponible dentro del saldo';
    }

    return {
      ...b,
      color,
      montoBase,
      montoUsdPlan: Number(b.amount || 0),
      montoActualGuardado: Number(b.current_amount || 0),
      realEjecutado,
      detalleReal,
      restante: Math.max(0, montoBase - realEjecutado)
    };
  });

  const pieData = divisionItems.map((d) => ({
    name: d.category,
    value: d.montoBase,
    fill: d.color
  }));

  const catActiva = activeBudget !== null ? divisionItems[activeBudget] : null;
  const walletVes = Number(walletBalance || 0) * t;

  const fmtMoneda = (usd) => {
    if (monedaVista === 'VES') {
      return `Bs. ${(Number(usd || 0) * t).toLocaleString('es-VE', { maximumFractionDigits: 2 })}`;
    }
    return `$${Number(usd || 0).toFixed(2)}`;
  };

  return (
    <Widget className="col-span-1 md:col-span-2 lg:col-span-3 relative overflow-hidden">
      <div className="absolute -top-24 -left-24 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Cabecera */}
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/30">
            <Wallet className="text-emerald-300" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-wide text-white">
              Ingresos, Presupuesto y Vinculación
            </h2>
            <p className="text-[11px] text-gray-300 flex items-center gap-1">
              <Link2 size={12} className="text-cyan-300" /> 4 categorías únicas · Sincronizado con Gastos, Binance, Metas y Saldo Actual
            </p>
          </div>
        </div>

        <button
          onClick={organizarConIA}
          disabled={cargandoIA}
          className="bg-gradient-to-r from-emerald-500/60 to-cyan-500/60 hover:from-emerald-500/80 hover:to-cyan-500/80 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-bold border border-white/20 flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all"
        >
          <Sparkles size={15} />
          {cargandoIA ? 'Organizando...' : 'Organizar Saldo Actual con IA'}
        </button>
      </div>

      {/* Tarjetas superiores */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 relative overflow-hidden">
          <p className="text-[11px] text-gray-300 flex items-center gap-1.5">
            <DollarSign size={14} className="text-emerald-400" /> Saldo disponible actual
          </p>

          {editandoWallet ? (
            <div className="mt-2 space-y-2">
              <div className="flex gap-1.5">
                <button
                  onClick={() => cambiarMonedaWallet('USD')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                    monedaWallet === 'USD' ? 'bg-emerald-500/40 text-white' : 'bg-white/10 text-gray-300'
                  }`}
                >
                  $ USD
                </button>
                <button
                  onClick={() => cambiarMonedaWallet('VES')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                    monedaWallet === 'VES' ? 'bg-emerald-500/40 text-white' : 'bg-white/10 text-gray-300'
                  }`}
                >
                  Bs. VES
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={nuevoWallet}
                  onChange={(e) => setNuevoWallet(e.target.value)}
                  placeholder={monedaWallet === 'USD' ? '202.00' : '190778,70'}
                  className="w-full bg-black/60 border border-emerald-500/50 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none"
                  autoFocus
                />
                <button onClick={guardarWallet} className="bg-emerald-500/30 text-emerald-300 p-2 rounded-lg">
                  <Check size={16} />
                </button>
                <button onClick={() => setEditandoWallet(false)} className="bg-red-500/20 text-red-300 p-2 rounded-lg">
                  <X size={16} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-end justify-between mt-1">
              <div>
                <p className="text-3xl font-black text-emerald-300 drop-shadow">
                  ${Number(walletBalance || 0).toFixed(2)}
                </p>
                <p className="text-xs text-gray-200 font-medium">
                  ≈ Bs. {walletVes.toLocaleString('es-VE', { maximumFractionDigits: 2 })}
                </p>
              </div>
              <button
                onClick={() => {
                  setEditandoWallet(true);
                  setMonedaWallet('USD');
                  setNuevoWallet(Number(walletBalance || 0).toFixed(2));
                }}
                className="text-emerald-300/80 hover:text-emerald-200 p-2 bg-white/5 rounded-xl"
                title="Editar saldo (USD o Bs.)"
              >
                <Edit3 size={15} />
              </button>
            </div>
          )}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-[11px] text-gray-300 flex items-center gap-1.5">
            <CalendarClock size={14} className="text-cyan-400" /> Ingreso mensual planificado
          </p>
          <p className="text-3xl font-black text-white mt-1">${totalMes.toFixed(2)}</p>
          <p className="text-xs text-cyan-300 font-medium">
            ≈ Bs. {(totalMes * t).toLocaleString('es-VE', { maximumFractionDigits: 2 })}
          </p>
          <div className="w-full h-2 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-700"
              style={{ width: `${totalMes > 0 ? (totalRecibido / totalMes) * 100 : 0}%` }}
            />
          </div>
          <p className="text-[10px] text-gray-300 mt-1">
            Recibido este mes: <strong className="text-cyan-300">${totalRecibido.toFixed(2)}</strong>
          </p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-[11px] text-gray-300 flex items-center gap-1.5">
            <TrendingUp size={14} className="text-purple-400" /> Vinculación en tiempo real
          </p>
          <div className="grid grid-cols-2 gap-2 mt-1">
            <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-2">
              <span className="text-[9px] text-rose-200 uppercase">Gastos reales</span>
              <p className="text-sm font-black text-rose-300">${totalGastos.toFixed(2)}</p>
              <p className="text-[9px] text-gray-300">Internet: ${internetGastado.toFixed(0)}</p>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2">
              <span className="text-[9px] text-emerald-200 uppercase">Ahorro real</span>
              <p className="text-sm font-black text-emerald-300">${totalAhorroReal.toFixed(2)}</p>
              <p className="text-[9px] text-gray-300">Binance: ${binanceAhorrado.toFixed(2)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Selector de división */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 bg-white/5 border border-white/10 rounded-2xl p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-gray-200">Ver división de:</span>
          <button
            onClick={() => setVistaDivision('actual')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              vistaDivision === 'actual'
                ? 'bg-emerald-500/40 border-emerald-400 text-white shadow-lg'
                : 'bg-white/5 border-white/10 text-gray-300'
            }`}
          >
            1) Dinero Actual (${Number(walletBalance || 0).toFixed(0)})
          </button>
          <button
            onClick={() => setVistaDivision('mensual')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              vistaDivision === 'mensual'
                ? 'bg-cyan-500/40 border-cyan-400 text-white shadow-lg'
                : 'bg-white/5 border-white/10 text-gray-300'
            }`}
          >
            2) Flujo Mensual (${totalMes.toFixed(0)})
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMonedaVista('USD')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              monedaVista === 'USD' ? 'bg-cyan-500/40 text-white' : 'bg-white/10 text-gray-300'
            }`}
          >
            $ USD
          </button>
          <button
            onClick={() => setMonedaVista('VES')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              monedaVista === 'VES' ? 'bg-cyan-500/40 text-white' : 'bg-white/10 text-gray-300'
            }`}
          >
            Bs. VES
          </button>
        </div>
      </div>

      {/* Cuerpo principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pagos del mes */}
        <div className="lg:col-span-4">
          <h3 className="text-xs font-bold text-gray-200 mb-3 uppercase tracking-wider">
            Tus pagos del mes (pulsa para sumar a tu saldo)
          </h3>
          <div className="space-y-2.5">
            {listaIncomes.map((item, idx) => {
              const tip = tipsPagos.find((tp) => Number(tp.day) === Number(item.day_of_month));
              return (
                <div
                  key={item.id || idx}
                  className={`p-3 rounded-xl border transition-all ${
                    item.received
                      ? 'bg-emerald-500/10 border-emerald-400/40'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => handleToggleRecibido(item)}
                        className="text-emerald-400 hover:scale-110 transition-transform"
                        title={item.received ? 'Desmarcar y restar del saldo' : 'Marcar recibido y sumar al saldo'}
                      >
                        {item.received ? (
                          <CheckCircle2 size={20} />
                        ) : (
                          <Circle size={20} className="text-gray-300" />
                        )}
                      </button>
                      <div>
                        <p className="text-xs font-bold text-white">{item.label}</p>
                        <p className="text-[10px] text-gray-400">
                          Día {item.day_of_month} · ≈ Bs.{' '}
                          {(Number(item.amount) * t).toLocaleString('es-VE', {
                            maximumFractionDigits: 2
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-lg font-black text-cyan-300">
                      +${Number(item.amount).toFixed(2)}
                    </span>
                  </div>
                  {tip && (
                    <p className="text-[11px] text-cyan-200/90 mt-2 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1.5 rounded-lg">
                      💡 {tip.tip}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* División 4 categorías únicas */}
        <div className="lg:col-span-5">
          <h3 className="text-xs font-bold text-gray-200 mb-3 uppercase tracking-wider">
            División de {fmtMoneda(baseDivision)} ·{' '}
            {vistaDivision === 'actual' ? 'Dinero Actual' : 'Flujo Mensual'}
          </h3>

          <div className="space-y-3">
            {divisionItems.map((b, i) => {
              const pctReal =
                b.montoBase > 0 ? Math.min((b.realEjecutado / b.montoBase) * 100, 100) : 0;
              return (
                <div
                  key={b.id || i}
                  onMouseEnter={() => setActiveBudget(i)}
                  onMouseLeave={() => setActiveBudget(null)}
                  className={`p-3.5 rounded-xl bg-white/5 border transition-all ${
                    activeBudget === i ? 'border-white/30 bg-white/10' : 'border-white/10'
                  }`}
                  style={{ borderLeft: `4px solid ${b.color}` }}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      {b.category.toLowerCase().includes('binance') && (
                        <Coins size={13} className="text-amber-400" />
                      )}
                      {b.category}
                    </span>
                    <span className="text-xs font-black" style={{ color: b.color }}>
                      {Number(b.percentage).toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex justify-between items-baseline">
                    <p className="text-xl font-black text-white">{fmtMoneda(b.montoBase)}</p>
                    <p className="text-[10px] text-gray-300">
                      {vistaDivision === 'actual'
                        ? `Plan mensual: $${Number(b.montoUsdPlan).toFixed(2)}`
                        : `En $${Number(walletBalance || 0).toFixed(0)}: $${Number(
                            b.montoActualGuardado ||
                              (Number(walletBalance || 0) * Number(b.percentage)) / 100
                          ).toFixed(2)}`}
                    </p>
                  </div>

                  <div className="mt-2">
                    <div className="flex justify-between text-[10px] text-gray-300 mb-1">
                      <span>Ejecutado real: ${b.realEjecutado.toFixed(2)}</span>
                      <span>Restante: ${b.restante.toFixed(2)}</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${pctReal}%`, backgroundColor: b.color }}
                      />
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">{b.detalleReal}</p>
                  </div>

                  <p className="text-[11px] text-gray-300 mt-1.5 leading-relaxed">{b.advice}</p>

                  <button
                    onClick={() => aplicarCategoria(b, i)}
                    disabled={aplicandoIdx === i}
                    className="mt-2.5 w-full bg-white/10 hover:bg-emerald-500/30 border border-white/15 text-white py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <ArrowRightCircle size={13} />
                    {aplicandoIdx === i
                      ? 'Aplicando...'
                      : `Aplicar ${fmtMoneda(b.montoBase)} (resta de $${Number(walletBalance || 0).toFixed(0)})`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Columna derecha: Gráfico + Consejo */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          <div className="bg-slate-950/40 border border-white/10 rounded-2xl p-3 h-64 flex flex-col">
            <div className="flex justify-between items-center mb-1">
              <p className="text-[10px] text-cyan-200 font-bold uppercase tracking-wider flex items-center gap-1">
                <PieIcon size={12} /> 4 Categorías
              </p>
              <span className="text-[10px] text-gray-300 font-bold">
                {fmtMoneda(baseDivision)}
              </span>
            </div>

            <div className="flex-1 flex items-center gap-2">
              <div className="w-1/2 h-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={50}
                      innerRadius={28}
                      paddingAngle={4}
                      stroke="none"
                      onMouseEnter={(_, index) => setActiveBudget(index)}
                      onMouseLeave={() => setActiveBudget(null)}
                    >
                      {pieData.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={entry.fill}
                          opacity={activeBudget === null || activeBudget === i ? 1 : 0.35}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v) => fmtMoneda(v)}
                      contentStyle={{
                        backgroundColor: '#020617',
                        border: '1px solid rgba(255,255,255,0.15)',
                        borderRadius: '10px',
                        fontSize: '11px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                  {catActiva ? (
                    <>
                      <span className="text-[9px] text-gray-300 truncate max-w-[70px]">
                        {catActiva.category}
                      </span>
                      <span className="text-[11px] font-black text-white">
                        {fmtMoneda(catActiva.montoBase)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[9px] text-gray-400 uppercase">
                        {vistaDivision === 'actual' ? 'Actual' : 'Mensual'}
                      </span>
                      <span className="text-xs font-black text-cyan-300">
                        {fmtMoneda(baseDivision)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="w-1/2 space-y-1.5 text-[10px]">
                {divisionItems.map((d, i) => (
                  <div
                    key={i}
                    onMouseEnter={() => setActiveBudget(i)}
                    onMouseLeave={() => setActiveBudget(null)}
                    className={`flex items-center justify-between px-1.5 py-0.5 rounded cursor-pointer ${
                      activeBudget === i ? 'bg-white/10' : ''
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-gray-200 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: d.color, boxShadow: `0 0 6px ${d.color}` }}
                      />
                      {d.category}
                    </span>
                    <span className="font-bold text-gray-100">{Number(d.percentage).toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-900/40 to-cyan-900/40 border border-emerald-400/30 rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-emerald-200 mb-1 flex items-center gap-1">
              <TrendingUp size={12} /> Consejo del Asesor IA
            </p>
            <p className="text-[11px] text-emerald-50/90 leading-relaxed">
              {consejo ||
                'Pulsa "Organizar Saldo Actual con IA" para dividir tu dinero disponible y tu flujo mensual en 4 categorías.'}
            </p>
          </div>
        </div>
      </div>
    </Widget>
  );
}