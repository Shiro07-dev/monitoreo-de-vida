import { useState } from 'react';
import Widget from '../../components/Widget';
import { HeartPulse, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useLife } from '../../context/LifeContext';

export default function HealthWidget() {
  const { ejercicios, cargarTodo } = useLife();
  const [nuevo, setNuevo] = useState('');

  const toggle = async (id, completed) => {
    await supabase.from('health').update({ completed: !completed }).eq('id', id);
    cargarTodo();
  };

  const agregar = async (e) => {
    e.preventDefault();
    if (!nuevo.trim()) return;
    await supabase.from('health').insert([{ name: nuevo.trim(), completed: false }]);
    setNuevo('');
    cargarTodo();
  };

  const eliminar = async (id) => {
    await supabase.from('health').delete().eq('id', id);
    cargarTodo();
  };

  return (
    <Widget className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30">
          <HeartPulse className="text-emerald-300" size={17} />
        </div>
        <h2 className="text-md font-bold text-white">Salud (Hernia - Suave)</h2>
      </div>

      <form onSubmit={agregar} className="flex gap-2 mb-3">
        <input
          type="text"
          value={nuevo}
          onChange={(e) => setNuevo(e.target.value)}
          placeholder="Nuevo estiramiento suave..."
          className="flex-1 bg-white/5 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
        />
        <button type="submit" className="bg-emerald-500/30 text-emerald-100 p-2 rounded-xl">
          <Plus size={15} />
        </button>
      </form>

      <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {ejercicios.map((ej) => (
          <li
            key={ej.id}
            className="flex items-center justify-between group bg-white/5 p-2.5 rounded-xl border border-white/10 hover:bg-white/10"
          >
            <label className="flex items-center gap-2.5 cursor-pointer flex-1">
              <input type="checkbox" checked={!!ej.completed} onChange={() => toggle(ej.id, ej.completed)} className="hidden" />
              <CheckCircle2 size={18} className={ej.completed ? 'text-emerald-400' : 'text-gray-400'} />
              <span className={`text-xs ${ej.completed ? 'line-through text-gray-500' : 'text-gray-100'}`}>
                {ej.name}
              </span>
            </label>
            <button onClick={() => eliminar(ej.id)} className="text-rose-400 opacity-70 group-hover:opacity-100 p-1">
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </Widget>
  );
}