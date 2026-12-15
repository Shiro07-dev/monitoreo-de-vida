import { useState } from 'react';
import Widget from '../../components/Widget';
import { Calendar, Plus, Sparkles, Trash2, Bell, CheckCircle2, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useLife } from '../../context/LifeContext';
import { organizarSemanaIA } from '../../services/aiService';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function getStyleByTitle(title = '') {
  const t = title.toLowerCase();
  if (t.includes('trabajo')) return { color: '#38bdf8', border: 'border-sky-400/40', bg: 'bg-sky-500/10' };
  if (t.includes('kali') || t.includes('ciber') || t.includes('inglés') || t.includes('estudio'))
    return { color: '#c084fc', border: 'border-purple-400/40', bg: 'bg-purple-500/10' };
  if (t.includes('caminata') || t.includes('estira') || t.includes('salud'))
    return { color: '#34d399', border: 'border-emerald-400/40', bg: 'bg-emerald-500/10' };
  if (t.includes('dormir') || t.includes('skincare') || t.includes('baño'))
    return { color: '#22d3ee', border: 'border-cyan-400/40', bg: 'bg-cyan-500/10' };
  return { color: '#f59e0b', border: 'border-amber-400/40', bg: 'bg-amber-500/10' };
}

export default function ScheduleWidget() {
  const { horario, cargarTodo, metas, habitos } = useLife();
  const [diaActivo, setDiaActivo] = useState('Lunes');
  const [nuevo, setNuevo] = useState({ day: 'Lunes', title: '', time_range: '' });
  const [cargandoIA, setCargandoIA] = useState(false);

  const totalSemana = horario.length;
  const completados = horario.filter((h) => h.completed).length;
  const progreso = totalSemana > 0 ? (completados / totalSemana) * 100 : 0;

  const agregar = async (e) => {
    e.preventDefault();
    if (!nuevo.title.trim()) return;
    await supabase.from('schedule').insert([
      {
        day: nuevo.day,
        title: nuevo.title.trim(),
        time_range: nuevo.time_range.trim(),
        completed: false
      }
    ]);
    setNuevo({ day: diaActivo, title: '', time_range: '' });
    cargarTodo();
  };

  const toggleCompletado = async (item) => {
    await supabase.from('schedule').update({ completed: !item.completed }).eq('id', item.id);
    cargarTodo();
  };

  const eliminar = async (id) => {
    await supabase.from('schedule').delete().eq('id', id);
    cargarTodo();
  };

  const crearAlarmaDesdeBloque = async (bloque) => {
    const hora = bloque.time_range?.split('-')[0]?.trim();
    if (!hora) return alert('Agrega un rango tipo 18:00 - 19:00');
    await supabase.from('alarms').insert([{ title: bloque.title, time: hora, active: true }]);
    alert(`⏰ Alarma creada a las ${hora}`);
    cargarTodo();
  };

  const autoorganizar = async () => {
    setCargandoIA(true);
    try {
      const plan = await organizarSemanaIA({ metas, habitos });
      await supabase.from('schedule').delete().neq('id', 0);
      await supabase.from('schedule').insert(
        plan.map((p) => ({ ...p, completed: false }))
      );
      cargarTodo();
    } catch (e) {
      alert('Error IA: ' + e.message);
    } finally {
      setCargandoIA(false);
    }
  };

  const bloquesDia = horario.filter((h) => h.day === diaActivo);

  return (
    <Widget className="col-span-1 lg:col-span-2 relative overflow-hidden">
      <div className="absolute -top-20 -right-20 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col md:flex-row justify-between md:items-center gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-400/30">
            <Calendar className="text-cyan-300" size={18} />
          </div>
          <div>
            <h2 className="text-md font-bold text-white">Organizador Semanal</h2>
            <p className="text-[11px] text-gray-300">
              {completados}/{totalSemana} bloques completados esta semana
            </p>
          </div>
        </div>

        <button
          onClick={autoorganizar}
          disabled={cargandoIA}
          className="bg-gradient-to-r from-cyan-500/40 to-purple-500/40 hover:from-cyan-500/60 hover:to-purple-500/60 border border-white/15 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg transition-all"
        >
          <Sparkles size={14} />
          {cargandoIA ? 'Organizando...' : 'Organizar con IA'}
        </button>
      </div>

      {/* Barra de progreso semanal */}
      <div className="w-full h-2 bg-white/10 rounded-full mb-4 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500 transition-all duration-700"
          style={{ width: `${progreso}%` }}
        />
      </div>

      {/* Pestañas de días */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {DIAS.map((dia) => {
          const count = horario.filter((h) => h.day === dia).length;
          const activo = diaActivo === dia;
          return (
            <button
              key={dia}
              onClick={() => setDiaActivo(dia)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition-all flex items-center gap-1.5 ${
                activo
                  ? 'bg-gradient-to-r from-cyan-500/40 to-blue-600/40 border-cyan-400/50 text-white shadow-lg'
                  : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
              }`}
            >
              {dia}
              <span className="text-[10px] bg-black/40 px-1.5 rounded-full">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Formulario rápido */}
      <form onSubmit={agregar} className="flex flex-wrap gap-2 mb-4">
        <input
          type="text"
          placeholder={`Actividad para ${diaActivo} (Ej: Kali Linux)`}
          value={nuevo.title}
          onChange={(e) => setNuevo({ ...nuevo, title: e.target.value })}
          className="flex-1 min-w-[160px] bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
        />
        <input
          type="text"
          placeholder="Hora (18:00 - 19:30)"
          value={nuevo.time_range}
          onChange={(e) => setNuevo({ ...nuevo, time_range: e.target.value })}
          className="w-36 bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          onClick={() => setNuevo((n) => ({ ...n, day: diaActivo }))}
          className="bg-cyan-500/30 hover:bg-cyan-500/50 text-cyan-100 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"
        >
          <Plus size={14} /> Agregar
        </button>
      </form>

      {/* Timeline del día activo */}
      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
        {bloquesDia.length === 0 ? (
          <div className="text-center py-6 text-xs text-gray-400 bg-white/5 rounded-xl border border-dashed border-white/10">
            No hay actividades para {diaActivo}. Agrega una arriba o usa la IA.
          </div>
        ) : (
          bloquesDia.map((it) => {
            const st = getStyleByTitle(it.title);
            return (
              <div
                key={it.id}
                className={`flex items-center justify-between p-3 rounded-xl border ${st.border} ${st.bg} transition-all hover:bg-white/10`}
              >
                <div className="flex items-center gap-3 flex-1">
                  <button onClick={() => toggleCompletado(it)} className="shrink-0">
                    {it.completed ? (
                      <CheckCircle2 size={18} style={{ color: st.color }} />
                    ) : (
                      <Circle size={18} className="text-gray-400" />
                    )}
                  </button>
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        it.completed ? 'line-through text-gray-400' : 'text-white'
                      }`}
                    >
                      {it.title}
                    </p>
                    {it.time_range && (
                      <p className="text-[10px] text-gray-300">{it.time_range}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => crearAlarmaDesdeBloque(it)}
                    className="text-amber-300 hover:text-amber-200 p-1.5 rounded-lg hover:bg-amber-500/20"
                    title="Crear alarma"
                  >
                    <Bell size={14} />
                  </button>
                  <button
                    onClick={() => eliminar(it.id)}
                    className="text-rose-400 hover:text-rose-300 p-1.5 rounded-lg hover:bg-rose-500/20"
                    title="Eliminar"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Widget>
  );
}