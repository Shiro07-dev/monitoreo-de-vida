import { useState } from 'react';
import Widget from '../../components/Widget';
import { AlarmClock, Plus, Trash2, Bell, Power } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useLife, reproducirAlarma } from '../../context/LifeContext';

export default function AlarmsWidget() {
  const { alarmas, cargarTodo } = useLife();
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');

  const agregar = async (e) => {
    e.preventDefault();
    if (!title.trim() || !time) return;
    await supabase.from('alarms').insert([{ title: title.trim(), time, active: true }]);
    setTitle('');
    setTime('');
    cargarTodo();
  };

  const toggleActiva = async (id, active) => {
    await supabase.from('alarms').update({ active: !active }).eq('id', id);
    cargarTodo();
  };

  const eliminar = async (id) => {
    await supabase.from('alarms').delete().eq('id', id);
    cargarTodo();
  };

  const probarSonido = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    reproducirAlarma();
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('🔔 Prueba de alarma', { body: 'Las alarmas funcionan.' });
    }
  };

  return (
    <Widget className="col-span-1">
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/30">
            <AlarmClock className="text-amber-300" size={17} />
          </div>
          <h2 className="text-md font-bold text-white">Alarmas</h2>
        </div>
        <button
          onClick={probarSonido}
          className="text-[10px] bg-amber-500/20 border border-amber-400/30 text-amber-200 px-2.5 py-1 rounded-lg flex items-center gap-1"
        >
          <Bell size={12} /> Probar
        </button>
      </div>

      <form onSubmit={agregar} className="flex gap-1.5 mb-3">
        <input
          type="text"
          placeholder="Qué recordar..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 bg-white/5 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
        />
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="bg-white/5 border border-white/15 rounded-xl px-1.5 py-1.5 text-xs text-white"
        />
        <button type="submit" className="bg-amber-500/30 text-amber-100 p-2 rounded-xl">
          <Plus size={15} />
        </button>
      </form>

      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {alarmas.map((a) => (
          <div
            key={a.id}
            className={`flex items-center justify-between p-2.5 rounded-xl border ${
              a.active
                ? 'bg-amber-500/10 border-amber-400/30'
                : 'bg-white/5 border-white/10 opacity-60'
            }`}
          >
            <div>
              <p className="text-xs font-bold text-white">{a.time}</p>
              <p className="text-[11px] text-gray-300">{a.title}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => toggleActiva(a.id, a.active)}
                className={a.active ? 'text-emerald-400 p-1' : 'text-gray-400 p-1'}
              >
                <Power size={14} />
              </button>
              <button onClick={() => eliminar(a.id)} className="text-rose-400 p-1">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </Widget>
  );
}