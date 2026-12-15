const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS = ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile'];
const GEMINI_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest'];

function limpiarJSON(texto) {
  let t = (texto || '').trim();
  t = t.replace(/```json/gi, '').replace(/```/g, '').trim();
  const inicioArr = t.indexOf('[');
  const finArr = t.lastIndexOf(']');
  const inicioObj = t.indexOf('{');
  const finObj = t.lastIndexOf('}');

  if (inicioArr !== -1 && finArr !== -1 && (inicioObj === -1 || inicioArr < inicioObj)) {
    return t.slice(inicioArr, finArr + 1);
  }
  if (inicioObj !== -1 && finObj !== -1) {
    return t.slice(inicioObj, finObj + 1);
  }
  return t;
}

async function fetchConTimeout(url, options, timeoutMs = 10000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function llamarGroq(prompt, systemInstruction = '') {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!apiKey) throw new Error('Sin VITE_GROQ_API_KEY');

  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  let ultimoError = null;
  for (const model of GROQ_MODELS) {
    try {
      const res = await fetchConTimeout(
        GROQ_URL,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.7,
            max_tokens: 1000
          })
        },
        9000
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      const texto = data?.choices?.[0]?.message?.content;
      if (texto) return texto;
    } catch (err) {
      ultimoError = err;
    }
  }
  throw ultimoError || new Error('Groq no disponible');
}

async function llamarGemini(prompt, systemInstruction = '') {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) throw new Error('Sin VITE_GEMINI_API_KEY');

  const textoCompleto = systemInstruction
    ? `${systemInstruction}\n\n---\n\n${prompt}`
    : prompt;

  let ultimoError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetchConTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: textoCompleto }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1000 }
          })
        },
        11000
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (texto) return texto;
    } catch (err) {
      ultimoError = err;
    }
  }
  throw ultimoError || new Error('Gemini no disponible');
}

async function llamarIA(prompt, systemInstruction = '') {
  try {
    return await llamarGroq(prompt, systemInstruction);
  } catch (e1) {
    try {
      return await llamarGemini(prompt, systemInstruction);
    } catch (e2) {
      throw new Error(`${e1.message} | ${e2.message}`);
    }
  }
}

// 1. Análisis financiero
export async function analizarFinanzasIA(contexto) {
  const metas = contexto.metas || [];
  const gastos = contexto.gastos || [];
  const totalAhorro = metas.reduce((a, m) => a + Number(m.current_amount || 0), 0);
  const totalGastos = gastos.reduce((a, g) => a + Number(g.amount || 0), 0);
  const binance = metas.find((m) => m.name?.toLowerCase() === 'binance')?.current_amount || 0;

  const prompt = `Analiza mis finanzas personales en Venezuela.
Dólar BCV: ${contexto.tasa} Bs.
Saldo disponible actual: $${Number(contexto.walletBalance || 0).toFixed(2)}.
Ahorro total: $${totalAhorro.toFixed(2)} (Binance USDT: $${binance}).
Gastos recientes: ${JSON.stringify(gastos.slice(0, 8))}
Dame un análisis breve, directo y motivador (máximo 4 oraciones, sin markdown, en español).`;

  try {
    return await llamarIA(prompt, 'Eres asesor financiero experto en Venezuela, inflación y USDT.');
  } catch {
    if (totalGastos > totalAhorro && totalGastos > 0) {
      return `Tienes $${totalAhorro.toFixed(2)} ahorrados y $${totalGastos.toFixed(2)} en gastos recientes. Con el dólar a Bs. ${Number(contexto.tasa || 0).toFixed(2)}, intenta recortar gastos variables y pasar tus bolívares a USDT en Binance (tienes $${binance}) apenas recibas cada pago.`;
    }
    return `Llevas $${totalAhorro.toFixed(2)} ahorrados (Binance: $${binance}) frente a $${totalGastos.toFixed(2)} en gastos. Mantén el hábito de comprar USDT por P2P cada mes para protegerte de la devaluación (BCV Bs. ${Number(contexto.tasa || 0).toFixed(2)}).`;
  }
}

// 2. Organizador semanal
export async function organizarSemanaIA(contexto) {
  const prompt = `Genera un horario semanal en Venezuela:
- Trabajo 8:00-12:00 y 13:00-17:00 (Lunes a Viernes).
- Hernia inguinal: solo estiramientos suaves/caminata, CERO abdominales.
- Dormir 21:30.
- Estudiar Ciberseguridad (Kali Linux) e Inglés.
- Skincare: agua con hielo al despertar, baño a las 17:00, crema+vaselina en la noche.
Contexto: ${JSON.stringify(contexto)}
Devuelve SOLO JSON válido (sin markdown):
[{"day":"Lunes","title":"Trabajo","time_range":"08:00 - 12:00"}]
Incluye Lunes a Domingo, máximo 4 bloques por día.`;

  try {
    const raw = await llamarIA(prompt);
    return JSON.parse(limpiarJSON(raw));
  } catch {
    const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const plan = [];
    dias.forEach((day) => {
      if (['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'].includes(day)) {
        plan.push({ day, title: 'Trabajo', time_range: '08:00 - 12:00' });
        plan.push({ day, title: 'Trabajo', time_range: '13:00 - 17:00' });
        plan.push({ day, title: 'Baño + Descanso', time_range: '17:00 - 17:30' });
        plan.push({
          day,
          title: day === 'Lunes' || day === 'Miércoles' ? 'Ciberseguridad (Kali)' : 'Inglés + Repaso',
          time_range: '18:00 - 19:30'
        });
      } else {
        plan.push({ day, title: 'Estudio Ciberseguridad / Inglés', time_range: '09:00 - 11:00' });
        plan.push({ day, title: 'Caminata suave (Hernia)', time_range: '16:00 - 16:30' });
      }
      plan.push({ day, title: 'Skincare + Dormir (9:30 PM)', time_range: '21:00 - 21:30' });
    });
    return plan;
  }
}

// 3. Organizador dinámico de Saldo Actual + Flujo Mensual
export async function organizarIngresosIA(contexto) {
  const wallet = Number(contexto.walletBalance || 0);
  const totalMes = Number(
    contexto.totalMes ||
      (contexto.incomes || []).reduce((a, b) => a + Number(b.amount || 0), 0) ||
      0
  );

  const prompt = `Organiza el presupuesto de una persona en Venezuela.
Debes organizar DOS bolsas reales en 4 categorías exactas:
1) SALDO ACTUAL DISPONIBLE: $${wallet.toFixed(2)}
2) FLUJO MENSUAL PLANIFICADO: $${totalMes.toFixed(2)}

Dólar BCV: Bs. ${Number(contexto.tasa || 0).toFixed(2)}.
Metas/Ahorros actuales: ${JSON.stringify(contexto.metas || [])}
Gastos recientes: ${JSON.stringify((contexto.gastos || []).slice(0, 8))}

Categorías obligatorias (mismos nombres, colores y target_module):
- "Gastos y Familia" (color #38bdf8, target_module "expenses")
- "Ahorro Binance USDT" (color #f59e0b, target_module "binance")
- "Metas y Estudio" (color #a855f7, target_module "metas")
- "Colchón / Reserva" (color #10b981, target_module "reserva")

Devuelve SOLO un JSON válido (sin markdown) con esta forma exacta:
{
  "reply": "Consejo breve (máx 3 oraciones) mencionando tu saldo actual ($${wallet.toFixed(2)}) y tu flujo mensual ($${totalMes.toFixed(2)})",
  "budget": [
    {"category":"Gastos y Familia","percentage":45,"amount":0,"advice":"...","color":"#38bdf8","target_module":"expenses"},
    {"category":"Ahorro Binance USDT","percentage":7.41,"amount":0,"advice":"...","color":"#f59e0b","target_module":"binance"},
    {"category":"Metas y Estudio","percentage":25,"amount":0,"advice":"...","color":"#a855f7","target_module":"metas"},
    {"category":"Colchón / Reserva","percentage":22.59,"amount":0,"advice":"...","color":"#10b981","target_module":"reserva"}
  ],
  "actual_budget": [
    {"category":"Gastos y Familia","percentage":45,"amount":0,"advice":"...","color":"#38bdf8","target_module":"expenses"},
    {"category":"Ahorro Binance USDT","percentage":7.41,"amount":0,"advice":"...","color":"#f59e0b","target_module":"binance"},
    {"category":"Metas y Estudio","percentage":25,"amount":0,"advice":"...","color":"#a855f7","target_module":"metas"},
    {"category":"Colchón / Reserva","percentage":22.59,"amount":0,"advice":"...","color":"#10b981","target_module":"reserva"}
  ],
  "payment_advice": [
    {"day": 7, "amount": 0, "tip": "..."}
  ]
}

Reglas estrictas:
- Los montos de "budget" deben sumar EXACTAMENTE $${totalMes.toFixed(2)}.
- Los montos de "actual_budget" deben sumar EXACTAMENTE $${wallet.toFixed(2)}.
- Los porcentajes de cada lista deben sumar 100.
- Si el flujo mensual no es múltiplo exacto, ajusta los decimales para que cuadre.`;

  try {
    const raw = await llamarIA(
      prompt,
      'Eres asesor financiero experto en Venezuela, inflación, USDT y presupuesto familiar.'
    );
    return JSON.parse(limpiarJSON(raw));
  } catch {
    const pctList = [45, 7.41, 25, 22.59];
    const cats = [
      {
        category: 'Gastos y Familia',
        color: '#38bdf8',
        target_module: 'expenses',
        advice: 'Internet, comida, transporte y apoyo en casa.'
      },
      {
        category: 'Ahorro Binance USDT',
        color: '#f59e0b',
        target_module: 'binance',
        advice: 'Comprar USDT por P2P en cada pago para protegerte de la devaluación.'
      },
      {
        category: 'Metas y Estudio',
        color: '#a855f7',
        target_module: 'metas',
        advice: 'Carro, Samsung, PC y formación en Ciberseguridad/Inglés.'
      },
      {
        category: 'Colchón / Reserva',
        color: '#10b981',
        target_module: 'reserva',
        advice: 'Emergencias, salud/hernia y gastos imprevistos.'
      }
    ];

    const budget = cats.map((c, i) => ({
      ...c,
      percentage: pctList[i],
      amount: Number(((totalMes * pctList[i]) / 100).toFixed(2))
    }));

    const actual_budget = cats.map((c, i) => ({
      ...c,
      percentage: pctList[i],
      amount: Number(((wallet * pctList[i]) / 100).toFixed(2))
    }));

    return {
      reply: `Con $${wallet.toFixed(2)} actuales y $${totalMes.toFixed(2)} al mes: cubre primero gastos esenciales/familia, aparta una parte en USDT y destina porcentaje fijo a metas y reserva.`,
      budget,
      actual_budget,
      payment_advice: []
    };
  }
}

// 4. IA Maestra
export async function ejecutarComandoMaestroIA(mensajeUsuario, contexto) {
  const texto = (mensajeUsuario || '').trim();
  const lower = texto.toLowerCase();

  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|saludos|que tal)[!.? ]*$/i.test(lower)) {
    const totalAhorro = (contexto.metas || []).reduce((a, m) => a + Number(m.current_amount || 0), 0);
    return {
      reply: `¡Hola, amigo! Tienes $${Number(contexto.walletBalance || 0).toFixed(2)} disponibles y $${totalAhorro.toFixed(2)} ahorrados. ¿Qué quieres cambiar? Ej: "Suma $5 al carro", "Agrega gasto de $3 en Comida" o "Crea nota: repasar Nmap".`,
      actions: []
    };
  }

  if (/^(gracias|ok|listo|genial|perfecto)[!.? ]*$/i.test(lower)) {
    return { reply: '¡De nada! Aquí estoy cuando necesites otro ajuste.', actions: [] };
  }

  const system = `Eres el Agente Maestro de "Life Control".
Responde SIEMPRE en JSON válido sin markdown:
{
  "reply": "Respuesta corta y amigable",
  "actions": [
    // {"type":"ADD_FINANCE","name":"Moto","target_amount":800,"current_amount":0}
    // {"type":"UPDATE_FINANCE","name":"Carro","amount":5} o {"set":20}
    // {"type":"DELETE_FINANCE","name":"Moto"}
    // {"type":"ADD_EXPENSE","description":"Comida","amount":3,"category":"Comida"}
    // {"type":"ADD_HABIT","name":"Meditar","alarm_time":"07:00"}
    // {"type":"ADD_HEALTH","name":"Estiramiento suave"}
    // {"type":"ADD_NOTE","title":"Comando Nmap","content":"nmap -sV ..."}
    // {"type":"ADD_SCHEDULE","day":"Martes","title":"Inglés","time_range":"18:00 - 19:00"}
    // {"type":"ADD_ALARM","title":"Estudiar Kali","time":"18:00"}
    // {"type":"SET_BACKGROUND","url":"https://..."}
    // {"type":"UPDATE_WALLET","set":220}
  ]
}`;

  const prompt = `Contexto: Dólar ${contexto.tasa} Bs. Saldo disponible: $${Number(contexto.walletBalance || 0).toFixed(2)}. Metas: ${JSON.stringify(contexto.metas)}. Gastos: ${JSON.stringify((contexto.gastos || []).slice(0, 5))}. Hábitos: ${JSON.stringify(contexto.habitos)}.
Orden del usuario: "${texto}"`;

  try {
    const raw = await llamarIA(prompt, system);
    return JSON.parse(limpiarJSON(raw));
  } catch {
    if (/^suma\s+\$?([\d.,]+)\s+al?\s+(.+)/i.test(texto)) {
      const m = texto.match(/^suma\s+\$?([\d.,]+)\s+al?\s+(.+)/i);
      const monto = parseFloat(m[1].replace(',', '.'));
      const nombre = m[2].trim();
      return {
        reply: `Listo, sumé $${monto} a ${nombre}.`,
        actions: [{ type: 'UPDATE_FINANCE', name: nombre, amount: monto }]
      };
    }
    if (/^agrega(?:r)?\s+gasto\s+de\s+\$?([\d.,]+)\s+en\s+(.+)/i.test(texto)) {
      const m = texto.match(/^agrega(?:r)?\s+gasto\s+de\s+\$?([\d.,]+)\s+en\s+(.+)/i);
      const monto = parseFloat(m[1].replace(',', '.'));
      const cat = m[2].trim();
      return {
        reply: `Registré el gasto de $${monto} en ${cat}.`,
        actions: [{ type: 'ADD_EXPENSE', description: cat, amount: monto, category: cat }]
      };
    }
    return {
      reply: 'La IA está tardando un poco por ahora; puedes seguir usando los botones de cada módulo.',
      actions: []
    };
  }
}