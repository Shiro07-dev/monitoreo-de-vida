export function parseNumber(val) {
  if (typeof val === 'number') return isNaN(val) ? NaN : val;
  let s = String(val ?? '').trim().replace(/\s/g, '');
  if (!s) return NaN;

  if (s.includes('.') && s.includes(',')) {
    // Formato venezolano: 189.790,74 -> puntos miles, coma decimal
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    // Solo coma decimal: 190778,78
    s = s.replace(',', '.');
  } else if ((s.match(/\./g) || []).length > 1) {
    // Varios puntos sin coma: 189.790.000
    s = s.replace(/\./g, '');
  }
  const num = parseFloat(s);
  return isNaN(num) ? NaN : num;
}

export function formatVES(amountUsd, tasa) {
  const valor = Number(amountUsd || 0) * Number(tasa || 0);
  return valor.toLocaleString('es-VE', { maximumFractionDigits: 2 });
}

export function formatUSD(amount) {
  return Number(amount || 0).toFixed(2);
}