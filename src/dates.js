// Fechas de la interfaz ("AAAA-MM-DD"). Mismos cálculos que src/render/js/app.js de Licencias.

function toUtc(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtc(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(date, days) {
  const result = toUtc(date);
  result.setUTCDate(result.getUTCDate() + days);
  return fromUtc(result);
}

// Suma meses sin pasarse al mes siguiente (31/01 + 1 mes = 28/02)
function addMonths(date, months) {
  const start = toUtc(date);
  const result = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(start.getUTCDate(), lastDay));
  return fromUtc(result);
}

// Último día de un período de N meses: el día anterior al mismo día del mes de término
// (22/10 → 21/11). Si ese día no existe en el mes de término, es el último del mes (31/01 → 28/02).
export function periodEnd(start, months) {
  const sameDay = addMonths(start, months);
  return toUtc(sameDay).getUTCDate() < toUtc(start).getUTCDate() ? sameDay : addDays(sameDay, -1);
}

export function daysBetween(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
}

export function formatDate(date) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}
