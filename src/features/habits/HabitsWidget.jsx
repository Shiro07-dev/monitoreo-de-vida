import { useState } from 'react';
import Widget from '../../components/Widget';
import { Moon, Plus, Trash2, Bell, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useLife } from '../../context/LifeContext';

export default function HabitsWidget() {
  const { habitos, cargarTodo } = useLife();
  const [nuevoHabito, setNuevoHabito] = useState('');
  const [horaAlarma, setHoraAlarma] = useState('');

  const toggleHabito = async (id, completed) => {
    await supabase.from('habits').update({ completed: !completed }).eq('id', id);
    cargarTodo();
  };

  const agregarHabito = async (e) => {
    e.preventDefault();
    if (!nuevoHabito.trim()) return;
    await supabase.from('habits').insert([
      { name: nuevoHabito.trim(), alarm_time: horaAlarma || null, completed: false }
    ]);
    setNuevoHabito('');
    setHoraAlarma('');
    cargarTodo();
  };

  const eliminarHabito = async (id) => {
    await supabase.from('habits').delete().eq('id', id);
    cargarTodo();
  };

  return (
    <Widget className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-xl bg-purple-500/20 border border-purple-400/30">
          <Moon className="text-purple-300" size={17} />
        </div>
        <h2 className="text-md font-bold text-white">Hábitos y Alarmas</h2>
      </div>

      <form onSubmit={agregarHabito} className="flex gap-1.5 mb-3">
        <input
          type="text"
          value={nuevoHabito}
          onChange={(e) => setNuevoHabito(e.target.value)}
          placeholder="Nuevo hábito..."
          className="flex-1 bg-white/5 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
        />
        <input
          type="time"
          value={horaAlarma}
          onChange={(e) => setHoraAlarma(e.target.value)}
          className="bg-white/5 border border-white/15 rounded-xl px-1.5 py-1.5 text-xs text-white"
        />
        <button type="submit" className="bg-purple-500/30 text-purple-100 p-2 rounded-xl hover:bg-purple-500/50">
          <Plus size={15} />
        </button>
      </form>

      <div className="space-y-2 flex-1 overflow-y-auto pr-1">
        {habitos.map((h) => (
          <div
            key={h.id}
            className="flex items-center justify-between group bg-white/5 p-2.5 rounded-xl border border-white/10 hover:bg-white/10 transition-all"
          >
            <label className="flex items-center gap-2.5 cursor-pointer flex-1">
              <input type="checkbox" checked={!!h.completed} onChange={() => toggleHabito(h.id, h.completed)} className="hidden" />
              <CheckCircle2 size={18} className={h.completed ? 'text-purple-400' : 'text-gray-400'} />
              <div>
                <span className={`text-xs block ${h.completed ? 'line-through text-gray-500' : 'text-gray-100'}`}>
                  {h.name}
                </span>
                {h.alarm_time && (
                  <span className="text-[10px] text-amber-300 flex items-center gap-1">
                    <Bell size={10} /> {h.alarm_time}
                  </span>
                )}
              </div>
            </label>
            <button onClick={() => eliminarHabito(h.id)} className="text-rose-400 opacity-70 group-hover:opacity-100 p-1">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </Widget>
  );
}