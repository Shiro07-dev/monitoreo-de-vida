import { useState } from 'react';
import Widget from '../../components/Widget';
import { DollarSign, CheckCircle2, Circle, Coins, Plus, Trash2, TrendingUp } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useLife } from '../../context/LifeContext';

export default function BinanceWidget() {
  const { tasa, metas, binancePlan, cargarTodo } = useLife();
  const t = Number(tasa || 1);

  const [editandoId, setEditandoId] = useState(null);
  const [valorInput, setValorInput] = useState('');
  const [moneda, setMoneda] = useState('USD');

  const binanceActual = Number(
    metas.find((m) => m.name?.toLowerCase() === 'binance')?.current_amount || 0
  );

  const totalPlanificado = binancePlan.reduce((a, b) => a + Number(b.target_usd || 0), 0);
  const totalAhorrado = binancePlan.reduce((a, b) => a + Number(b.saved_usd || 0), 0);
  const progreso = totalPlanificado > 0 ? (totalAhorrado / totalPlanificado) * 100 : 0;

  // Sincroniza la suma de binance_plan con la meta "Binance" de finances
  const sincronizarBinanceEnFinances = async (nuevoTotalUsd) => {
    const metaBinance = metas.find((m) => m.name?.toLowerCase() === 'binance');
    if (metaBinance) {
      await supabase
        .from('finances')
        .update({ current_amount: Number(nuevoTotalUsd.toFixed(2)) })
        .eq('id', metaBinance.id);
    } else {
      await supabase.from('finances').insert([
        { name: 'Binance', target_amount: 0, current_amount: Number(nuevoTotalUsd.toFixed(2)) }
      ]);
    }
  };

  const guardarAhorro = async (item) => {
    const raw = parseFloat(valorInput.toString().replace(',', '.'));
    if (isNaN(raw)) return alert('Ingresa un monto válido');

    const usd = moneda === 'VES' ? raw / t : raw;

    await supabase
      .from('binance_plan')
      .update({
        saved_usd: usd,
        completed: usd >= Number(item.target_usd || 5)
      })
      .eq('id', item.id);

    const nuevoTotal = binancePlan.reduce(
      (acc, b) => acc + (b.id === item.id ? usd : Number(b.saved_usd || 0)),
      0
    );

    await sincronizarBinanceEnFinances(nuevoTotal);
    setEditandoId(null);
    setValorInput('');
    cargarTodo();
  };

  const toggleCompletado = async (item) => {
    const nuevoEstado = !item.completed;
    const nuevoGuardado = nuevoEstado
      ? Math.max(Number(item.saved_usd || 0), Number(item.target_usd || 5))
      : Number(item.saved_usd || 0);

    await supabase
      .from('binance_plan')
      .update({ completed: nuevoEstado, saved_usd: nuevoGuardado })
      .eq('id', item.id);

    const nuevoTotal = binancePlan.reduce(
      (acc, b) => acc + (b.id === item.id ? nuevoGuardado : Number(b.saved_usd || 0)),
      0
    );
    await sincronizarBinanceEnFinances(nuevoTotal);
    cargarTodo();
  };

  return (
    <Widget className="col-span-1 md:col-span-2 lg:col-span-2 relative overflow-hidden">
      <div className="absolute -top-16 -right-16 w-64 h-64 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-yellow-500/20 border border-yellow-400/40">
            <Coins className="text-yellow-300" size={18} />
          </div>
          <div>
            <h2 className="text-md font-bold text-white">Ahorro Binance (USDT P2P)</h2>
            <p className="text-[11px] text-gray-300">
              $5 por cada pago: Día 7, 15, 21 y Fin de mes
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[10px] text-gray-400 uppercase">En Binance</p>
          <p className="text-lg font-black text-yellow-300">${binanceActual.toFixed(2)}</p>
          <p className="text-[10px] text-emerald-300">
            ≈ Bs. {(binanceActual * t).toLocaleString('es-VE', { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-xl p-3 mb-4">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-gray-200 font-semibold">Progreso mensual USDT</span>
          <span className="text-yellow-300 font-bold">
            ${totalAhorrado.toFixed(2)} / ${totalPlanificado.toFixed(2)} ({progreso.toFixed(0)}%)
          </span>
        </div>
        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 transition-all duration-700"
            style={{ width: `${Math.min(progreso, 100)}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {binancePlan.map((item) => (
          <div
            key={item.id}
            className={`p-3 rounded-xl border transition-all ${
              item.completed
                ? 'bg-yellow-500/10 border-yellow-400/40'
                : 'bg-white/5 border-white/10 hover:bg-white/10'
            }`}
          >
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                <button onClick={() => toggleCompletado(item)} className="text-yellow-400">
                  {item.completed ? <CheckCircle2 size={18} /> : <Circle size={18} className="text-gray-400" />}
                </button>
                <div>
                  <p className="text-xs font-bold text-white">{item.milestone}</p>
                  <p className="text-[10px] text-gray-400">Día {item.day_of_month} del mes</p>
                </div>
              </div>
              <span className="text-xs font-black text-yellow-300">
                Meta ${Number(item.target_usd).toFixed(2)}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-gray-300">
                Ahorrado: <strong className="text-emerald-300">${Number(item.saved_usd || 0).toFixed(2)}</strong>
              </span>
              <button
                onClick={() => {
                  setEditandoId(item.id);
                  setMoneda('USD');
                  setValorInput(Number(item.saved_usd || item.target_usd).toFixed(2));
                }}
                className="text-[10px] bg-yellow-500/20 hover:bg-yellow-500/40 text-yellow-200 px-2 py-1 rounded-lg flex items-center gap-1"
              >
                <Plus size={11} /> Editar monto
              </button>
            </div>

            {editandoId === item.id && (
              <div className="mt-2 space-y-1.5">
                <div className="flex gap-1">
                  <button
                    onClick={() => setMoneda('USD')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      moneda === 'USD' ? 'bg-yellow-500/40 text-white' : 'bg-white/10 text-gray-300'
                    }`}
                  >
                    $ USD
                  </button>
                  <button
                    onClick={() => setMoneda('VES')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      moneda === 'VES' ? 'bg-yellow-500/40 text-white' : 'bg-white/10 text-gray-300'
                    }`}
                  >
                    Bs. VES
                  </button>
                </div>
                <div className="flex gap-1">
                  <input
                    type="number"
                    step="0.01"
                    value={valorInput}
                    onChange={(e) => setValorInput(e.target.value)}
                    className="flex-1 bg-black/60 border border-yellow-500/50 rounded-lg px-2 py-1 text-xs text-white"
                    autoFocus
                  />
                  <button
                    onClick={() => guardarAhorro(item)}
                    className="bg-emerald-500/30 text-emerald-200 px-2.5 rounded-lg text-xs font-bold"
                  >
                    OK
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </Widget>
  );
}