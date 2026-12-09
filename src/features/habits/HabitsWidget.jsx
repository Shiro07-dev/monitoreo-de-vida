import { useState, useEffect } from 'react';
import Widget from '../../components/Widget';
import { Moon, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

export default function HabitsWidget() {
  const [habitos, setHabitos] = useState([]);
  const [nuevoHabito, setNuevoHabito] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    fetchHabitos();
    const subscription = supabase.channel('cambios-habitos').on('postgres_changes', { event: '*', schema: 'public', table: 'habits' }, () => fetchHabitos()).subscribe();
    return () => { supabase.removeChannel(subscription); };
  }, []);

  const fetchHabitos = async () => {
    const { data, error } = await supabase.from('habits').select('*').order('id');
    if (error) console.error("Error cargando hábitos:", error);
    else setHabitos(data || []);
  };

  const toggleHabito = async (id, completed) => {
    const { error } = await supabase.from('habits').update({ completed: !completed }).eq('id', id);
    if (error) alert("Error al marcar");
  };

  const agregarHabito = async (e) => {
    e.preventDefault();
    if (!nuevoHabito.trim()) return;
    setCargando(true);
    const { error } = await supabase.from('habits').insert([{ name: nuevoHabito.trim() }]);
    setCargando(false);
    
    if (error) {
      console.error(error);
      alert("Error al insertar hábito. Revisa F12");
    } else {
      setNuevoHabito('');
      fetchHabitos();
    }
  };

  const eliminarHabito = async (id) => {
    const { error } = await supabase.from('habits').delete().eq('id', id);
    if (error) alert("Error al eliminar");
    else fetchHabitos();
  };

  return (
    <Widget className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-4">
        <Moon className="text-purple-400" />
        <h2 className="text-md font-semibold tracking-wide">Hábitos Diarios</h2>
      </div>
      
      <form onSubmit={agregarHabito} className="flex gap-2 mb-4">
        <input type="text" value={nuevoHabito} onChange={e => setNuevoHabito(e.target.value)} placeholder="Agregar nuevo hábito..." className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors" />
        <button type="submit" disabled={cargando} className="bg-purple-500/20 text-purple-300 p-2.5 rounded-lg hover:bg-purple-500/40 transition-colors"><Plus size={16}/></button>
      </form>

      <div className="space-y-2 flex-1 overflow-y-auto pr-1">
        {habitos.length === 0 && <p className="text-xs text-gray-500 text-center mt-4">No hay hábitos aún.</p>}
        {habitos.map((habito) => (
          <div key={habito.id} className="flex items-center justify-between group bg-white/5 p-3 rounded-xl hover:bg-white/10 transition-colors border border-white/5">
            <label className="flex items-center gap-3 cursor-pointer flex-1">
              <input type="checkbox" checked={habito.completed} onChange={() => toggleHabito(habito.id, habito.completed)} className="hidden" />
              <CheckCircle2 size={20} className={`transition-colors ${habito.completed ? 'text-purple-400' : 'text-gray-500'}`} />
              <span className={`text-sm ${habito.completed ? 'line-through text-gray-500' : 'text-gray-200'}`}>
                {habito.name}
              </span>
            </label>
            <button onClick={() => eliminarHabito(habito.id)} className="text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 hover:bg-red-500/10 rounded-lg"><Trash2 size={16}/></button>
          </div>
        ))}
      </div>
    </Widget>
  );
}