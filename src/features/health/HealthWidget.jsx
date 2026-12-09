import { useState, useEffect } from 'react';
import Widget from '../../components/Widget';
import { HeartPulse, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

export default function HealthWidget() {
  const [ejercicios, setEjercicios] = useState([]);
  const [nuevo, setNuevo] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    fetchData();
    const subscription = supabase.channel('cambios-health').on('postgres_changes', { event: '*', schema: 'public', table: 'health' }, () => fetchData()).subscribe();
    return () => { supabase.removeChannel(subscription); };
  }, []);

  const fetchData = async () => {
    const { data, error } = await supabase.from('health').select('*').order('id');
    if (error) console.error("Error cargando salud:", error);
    else setEjercicios(data || []);
  };

  const toggle = async (id, completed) => {
    const { error } = await supabase.from('health').update({ completed: !completed }).eq('id', id);
    if (error) alert("Error al marcar");
  };

  const agregar = async (e) => {
    e.preventDefault();
    if (!nuevo.trim()) return;
    setCargando(true);
    const { error } = await supabase.from('health').insert([{ name: nuevo.trim() }]);
    setCargando(false);

    if (error) {
      console.error(error);
      alert("Error al insertar. Revisa F12");
    } else {
      setNuevo('');
      fetchData();
    }
  };

  const eliminar = async (id) => {
    const { error } = await supabase.from('health').delete().eq('id', id);
    if (error) alert("Error al eliminar");
    else fetchData();
  };

  return (
    <Widget className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-4">
        <HeartPulse className="text-green-400" />
        <h2 className="text-md font-semibold tracking-wide">Salud (Hernia)</h2>
      </div>

      <form onSubmit={agregar} className="flex gap-2 mb-4">
        <input type="text" value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="Nuevo ejercicio suave..." className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-green-500 transition-colors" />
        <button type="submit" disabled={cargando} className="bg-green-500/20 text-green-300 p-2.5 rounded-lg hover:bg-green-500/40 transition-colors"><Plus size={16}/></button>
      </form>

      <ul className="space-y-2 flex-1 overflow-y-auto pr-1">
        {ejercicios.length === 0 && <p className="text-xs text-gray-500 text-center mt-4">No hay ejercicios aún.</p>}
        {ejercicios.map(ej => (
          <li key={ej.id} className="flex items-center justify-between group bg-white/5 p-3 rounded-xl border border-white/5 hover:bg-white/10 transition-colors">
            <label className="flex items-center gap-3 cursor-pointer flex-1">
              <input type="checkbox" checked={ej.completed} onChange={() => toggle(ej.id, ej.completed)} className="hidden" />
              <CheckCircle2 size={20} className={`transition-colors ${ej.completed ? 'text-green-400' : 'text-gray-500'}`} />
              <span className={`text-sm ${ej.completed ? 'line-through text-gray-500' : 'text-gray-200'}`}>{ej.name}</span>
            </label>
            <button onClick={() => eliminar(ej.id)} className="text-red-400 opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 rounded-lg transition-all"><Trash2 size={16}/></button>
          </li>
        ))}
      </ul>
    </Widget>
  );
}