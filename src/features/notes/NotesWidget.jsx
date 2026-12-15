import { useState } from 'react';
import Widget from '../../components/Widget';
import { StickyNote, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useLife } from '../../context/LifeContext';

export default function NotesWidget() {
  const { notas, cargarTodo } = useLife();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const agregar = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await supabase.from('notes').insert([{ title: title.trim(), content: content.trim(), color: 'blue' }]);
    setTitle('');
    setContent('');
    cargarTodo();
  };

  const eliminar = async (id) => {
    await supabase.from('notes').delete().eq('id', id);
    cargarTodo();
  };

  return (
    <Widget className="col-span-1">
      <div className="flex items-center gap-2 mb-3">
        <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/30">
          <StickyNote className="text-amber-300" size={17} />
        </div>
        <h2 className="text-md font-bold text-white">Notas Rápidas</h2>
      </div>

      <form onSubmit={agregar} className="space-y-2 mb-4">
        <input
          type="text"
          placeholder="Título (Ej: Comando Nmap)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
        />
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Contenido..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <button type="submit" className="bg-amber-500/30 text-amber-100 px-3 rounded-xl">
            <Plus size={15} />
          </button>
        </div>
      </form>

      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {notas.map((n) => (
          <div
            key={n.id}
            className="bg-amber-500/10 border border-amber-400/25 p-2.5 rounded-xl flex justify-between items-start gap-2"
          >
            <div>
              <p className="text-xs font-bold text-amber-200">{n.title}</p>
              <p className="text-[11px] text-gray-200">{n.content}</p>
            </div>
            <button onClick={() => eliminar(n.id)} className="text-rose-400 p-1">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </Widget>
  );
}