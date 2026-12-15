import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { obtenerTasaDolar } from '../services/dolarApi';

const LifeContext = createContext();

export const DEFAULT_INCOMES = [
  { label: 'Pago 1 · Día 7', amount: 85, day_of_month: 7, received: false },
  { label: 'Pago 2 · Día 15', amount: 27, day_of_month: 15, received: false },
  { label: 'Pago 3 · Día 21', amount: 85, day_of_month: 21, received: false },
  { label: 'Pago Final · Fin de mes', amount: 73, day_of_month: 31, received: false }
];

export const DEFAULT_BUDGET = [
  {
    category: 'Gastos y Familia',
    percentage: 45,
    amount: 121.5,
    advice: 'Internet ($30), comida, transporte y apoyo en casa.',
    color: '#38bdf8',
    target_module: 'expenses'
  },
  {
    category: 'Ahorro Binance USDT',
    percentage: 7.41,
    amount: 20,
    advice: '$5 en cada pago (día 7, 15, 21 y fin de mes) por P2P.',
    color: '#f59e0b',
    target_module: 'binance'
  },
  {
    category: 'Metas y Estudio',
    percentage: 25,
    amount: 67.5,
    advice: 'Carro ($500), Samsung ($450), PC y Ciberseguridad/Inglés.',
    color: '#a855f7',
    target_module: 'metas'
  },
  {
    category: 'Colchón / Reserva',
    percentage: 22.59,
    amount: 61,
    advice: 'Emergencias, salud/hernia y gastos imprevistos.',
    color: '#10b981',
    target_module: 'reserva'
  }
];

export const DEFAULT_BINANCE_PLAN = [
  { milestone: 'Pago Día 7', day_of_month: 7, target_usd: 5, saved_usd: 0, completed: false },
  { milestone: 'Pago Día 15', day_of_month: 15, target_usd: 5, saved_usd: 0, completed: false },
  { milestone: 'Pago Día 21', day_of_month: 21, target_usd: 5, saved_usd: 0, completed: false },
  { milestone: 'Fin de mes (30/31)', day_of_month: 31, target_usd: 5, saved_usd: 0, completed: false }
];

let sharedAudioCtx = null;

export function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!sharedAudioCtx && Ctx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
  } catch (e) {
    console.warn('Audio unlock:', e);
  }
}

export function reproducirAlarma(titulo = '') {
  unlockAudio();
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = sharedAudioCtx || (Ctx ? new Ctx() : null);
    if (ctx) {
      const now = ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const offset = i * 0.45;
        [880, 660, 880].forEach((freq, j) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, now + offset + j * 0.12);
          gain.gain.setValueAtTime(0.28, now + offset + j * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + j * 0.12 + 0.11);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset + j * 0.12);
          osc.stop(now + offset + j * 0.12 + 0.12);
        });
      }
    }
  } catch (e) {
    console.warn('Error pitidos:', e);
  }

  try {
    if ('speechSynthesis' in window) {
      const msg = new SpeechSynthesisUtterance(
        titulo ? `Alarma. ${titulo}` : 'Alarma de Life Control'
      );
      msg.lang = 'es-VE';
      msg.volume = 1;
      window.speechSynthesis.speak(msg);
    }
  } catch (e) {
    console.warn('Error voz:', e);
  }
}

export function LifeProvider({ children }) {
  const [tasa, setTasa] = useState(936.35);
  const [metas, setMetas] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [habitos, setHabitos] = useState([]);
  const [ejercicios, setEjercicios] = useState([]);
  const [notas, setNotas] = useState([]);
  const [horario, setHorario] = useState([]);
  const [alarmas, setAlarmas] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [budgetPlan, setBudgetPlan] = useState([]);
  const [binancePlan, setBinancePlan] = useState([]);
  const [walletBalance, setWalletBalance] = useState(202);
  const [alarmaActiva, setAlarmaActiva] = useState(null);

  const [fondo, setFondoState] = useState(() => localStorage.getItem('life_bg') || '/fondo.jpg');

  const setFondo = (nuevoFondo) => {
    setFondoState(nuevoFondo);
    try {
      localStorage.setItem('life_bg', nuevoFondo);
    } catch (e) {
      console.warn(e);
    }
  };

  // Precisión de 6 decimales para no perder bolívares al convertir con la tasa
  const actualizarWallet = useCallback(async (nuevoMontoUsd) => {
    const limpio = Number(Math.max(0, Number(nuevoMontoUsd || 0)).toFixed(6));
    setWalletBalance(limpio);
    try {
      const { data: existing } = await supabase.from('wallet').select('id').limit(1);
      if (existing && existing.length > 0) {
        await supabase.from('wallet').update({ balance_usd: limpio }).eq('id', existing[0].id);
      } else {
        await supabase.from('wallet').insert([{ id: 1, balance_usd: limpio }]);
      }
    } catch (e) {
      console.error('Error wallet:', e);
    }
  }, []);

  const descontarDeWallet = useCallback(
    async (montoUsd) => {
      const nuevo = Math.max(0, Number(walletBalance || 0) - Number(montoUsd || 0));
      await actualizarWallet(nuevo);
      return nuevo;
    },
    [walletBalance, actualizarWallet]
  );

  const cargarTodo = useCallback(async () => {
    const [f, g, h, he, n, sc, al, inc, bp, w, bin] = await Promise.all([
      supabase.from('finances').select('*').order('id'),
      supabase.from('expenses').select('*').order('id', { ascending: false }).limit(50),
      supabase.from('habits').select('*').order('id'),
      supabase.from('health').select('*').order('id'),
      supabase.from('notes').select('*').order('id', { ascending: false }),
      supabase.from('schedule').select('*').order('id'),
      supabase.from('alarms').select('*').order('time'),
      supabase.from('incomes').select('*').order('day_of_month'),
      supabase.from('budget_plan').select('*').order('id'),
      supabase.from('wallet').select('*').limit(1),
      supabase.from('binance_plan').select('*').order('day_of_month')
    ]);

    // 1. Incomes
    let incomesData = inc.data || [];
    if (incomesData.length === 0) {
      const { data: inserted } = await supabase.from('incomes').insert(DEFAULT_INCOMES).select();
      if (inserted) incomesData = inserted;
    }

    // 2. Budget plan (siempre exactamente 4 categorías únicas con Binance)
    let budgetData = bp.data || [];
    const nombresUnicos = new Set(
      budgetData.map((b) => (b.category || '').toLowerCase().trim())
    );
    const tieneBinance = [...nombresUnicos].some((n) => n.includes('binance'));

    if (budgetData.length !== 4 || !tieneBinance) {
      await supabase.from('budget_plan').delete().neq('id', 0);
      const { data: inserted } = await supabase.from('budget_plan').insert(DEFAULT_BUDGET).select();
      if (inserted) budgetData = inserted;
    }

    // 3. Binance plan
    let binanceData = bin.data || [];
    if (binanceData.length === 0) {
      const { data: inserted } = await supabase
        .from('binance_plan')
        .insert(DEFAULT_BINANCE_PLAN)
        .select();
      if (inserted) binanceData = inserted;
    }

    // 4. Seed gasto Internet $30 si está vacío
    let gastosData = g.data || [];
    if (gastosData.length === 0) {
      const { data: insertedG } = await supabase
        .from('expenses')
        .insert([{ description: 'Internet mensual', amount: 30, category: 'Internet' }])
        .select();
      if (insertedG) gastosData = insertedG;
    }

    // 5. Wallet
    let walletVal = 202;
    if (w.data && w.data[0]) {
      walletVal = Number(w.data[0].balance_usd ?? 202);
    } else {
      await supabase.from('wallet').insert([{ id: 1, balance_usd: 202 }]);
    }

    setMetas(f.data || []);
    setGastos(gastosData);
    setHabitos(h.data || []);
    setEjercicios(he.data || []);
    setNotas(n.data || []);
    setHorario(sc.data || []);
    setAlarmas(al.data || []);
    setIncomes(incomesData);
    setBudgetPlan(budgetData);
    setBinancePlan(binanceData);
    setWalletBalance(walletVal);
  }, []);

  useEffect(() => {
    cargarTodo();
    obtenerTasaDolar().then(setTasa);

    const onUserClick = () => unlockAudio();
    window.addEventListener('pointerdown', onUserClick);

    const channel = supabase
      .channel('life-realtime-all')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => cargarTodo())
      .subscribe();

    const polling = setInterval(() => cargarTodo(), 45000);
    return () => {
      window.removeEventListener('pointerdown', onUserClick);
      supabase.removeChannel(channel);
      clearInterval(polling);
    };
  }, [cargarTodo]);

  useEffect(() => {
    const disparar = (titulo, cuerpo) => {
      setAlarmaActiva({ titulo, cuerpo });
      reproducirAlarma(titulo);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(titulo, { body: cuerpo, icon: '/fondo.jpg' });
      }
    };

    let ultimaClaveAlarma = '';
    let ultimaClaveHabito = '';

    const revisar = () => {
      const ahora = new Date();
      const horaActual = `${ahora.getHours().toString().padStart(2, '0')}:${ahora
        .getMinutes()
        .toString()
        .padStart(2, '0')}`;
      const claveAlarma = `${ahora.toDateString()}-${horaActual}`;

      if (horaActual !== ultimaClaveAlarma) {
        const alarma = alarmas.find((a) => a.active && a.time === horaActual);
        if (alarma) {
          ultimaClaveAlarma = horaActual;
          disparar('⏰ Life Control - Alarma', alarma.title);
        }
      }

      if (claveAlarma !== ultimaClaveHabito) {
        const habito = habitos.find((h) => !h.completed && h.alarm_time === horaActual);
        if (habito) {
          ultimaClaveHabito = claveAlarma;
          disparar('🔔 Hábito pendiente', habito.name);
        }
      }
    };

    revisar();
    const timer = setInterval(revisar, 10000);
    return () => clearInterval(timer);
  }, [alarmas, habitos]);

  const ejecutarAccionesIA = async (actions = []) => {
    for (const act of actions) {
      try {
        if (act.type === 'ADD_FINANCE') {
          await supabase.from('finances').insert([
            {
              name: act.name,
              target_amount: Number(act.target_amount) || 0,
              current_amount: Number(act.current_amount) || 0
            }
          ]);
        } else if (act.type === 'UPDATE_FINANCE') {
          const { data } = await supabase
            .from('finances')
            .select('*')
            .ilike('name', act.name)
            .maybeSingle();
          if (data) {
            const nuevo =
              act.set !== undefined
                ? Number(act.set)
                : Number(data.current_amount || 0) + Number(act.amount || 0);
            await supabase.from('finances').update({ current_amount: nuevo }).eq('id', data.id);
          } else {
            await supabase.from('finances').insert([
              {
                name: act.name,
                target_amount: Number(act.target_amount) || 0,
                current_amount: Number(act.set ?? act.amount ?? 0)
              }
            ]);
          }
        } else if (act.type === 'DELETE_FINANCE') {
          await supabase.from('finances').delete().ilike('name', act.name);
        } else if (act.type === 'ADD_EXPENSE') {
          await supabase.from('expenses').insert([
            {
              description: act.description || 'Gasto IA',
              amount: Number(act.amount) || 0,
              category: act.category || 'General'
            }
          ]);
        } else if (act.type === 'ADD_HABIT') {
          await supabase.from('habits').insert([
            { name: act.name, alarm_time: act.alarm_time || null, completed: false }
          ]);
        } else if (act.type === 'ADD_HEALTH') {
          await supabase.from('health').insert([{ name: act.name, completed: false }]);
        } else if (act.type === 'ADD_NOTE') {
          await supabase.from('notes').insert([
            { title: act.title || 'Nota IA', content: act.content || '', color: 'blue' }
          ]);
        } else if (act.type === 'ADD_SCHEDULE') {
          await supabase.from('schedule').insert([
            {
              day: act.day || 'Lunes',
              title: act.title,
              time_range: act.time_range || '',
              completed: false
            }
          ]);
        } else if (act.type === 'ADD_ALARM') {
          await supabase.from('alarms').insert([
            { title: act.title || 'Alarma IA', time: act.time, active: true }
          ]);
        } else if (act.type === 'SET_BACKGROUND') {
          if (act.url) setFondo(act.url);
        } else if (act.type === 'UPDATE_WALLET') {
          await actualizarWallet(Number(act.set ?? act.amount ?? 0));
        }
      } catch (err) {
        console.error('Error acción IA:', act, err);
      }
    }
    await cargarTodo();
  };

  return (
    <LifeContext.Provider
      value={{
        tasa,
        metas,
        gastos,
        habitos,
        ejercicios,
        notas,
        horario,
        alarmas,
        incomes,
        budgetPlan,
        binancePlan,
        walletBalance,
        fondo,
        setFondo,
        alarmaActiva,
        setAlarmaActiva,
        cargarTodo,
        ejecutarAccionesIA,
        reproducirAlarma,
        actualizarWallet,
        descontarDeWallet
      }}
    >
      {children}
    </LifeContext.Provider>
  );
}

export const useLife = () => useContext(LifeContext);