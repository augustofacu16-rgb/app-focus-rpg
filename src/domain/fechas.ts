const PATRON_FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const PATRON_FECHA_DDMMAAAA = /^\d{2}\/\d{2}\/\d{4}$/;
const MILISEGUNDOS_POR_DIA = 86_400_000;

function pad2(valor: number): string {
  return String(valor).padStart(2, '0');
}

function pad4(valor: number): string {
  return String(valor).padStart(4, '0');
}

function formatearUTC(fecha: Date): string {
  return `${pad4(fecha.getUTCFullYear())}-${pad2(fecha.getUTCMonth() + 1)}-${pad2(fecha.getUTCDate())}`;
}

function parsearPartesISO(fechaISO: string): [number, number, number] {
  const [anioTexto, mesTexto, diaTexto] = fechaISO.split('-');
  return [Number(anioTexto), Number(mesTexto), Number(diaTexto)];
}

/** Verifica que una cadena tenga formato AAAA-MM-DD y represente una fecha calendario real. */
export function esFechaISOValida(fechaISO: string): boolean {
  if (!PATRON_FECHA_ISO.test(fechaISO)) {
    return false;
  }

  const [anio, mes, dia] = parsearPartesISO(fechaISO);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return false;
  }

  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return formatearUTC(fecha) === fechaISO;
}

/** Convierte una fecha a formato local AAAA-MM-DD sin deriva horaria UTC. */
export function obtenerFechaLocalISO(fecha: Date = new Date()): string {
  return `${pad4(fecha.getFullYear())}-${pad2(fecha.getMonth() + 1)}-${pad2(fecha.getDate())}`;
}

/** Suma o resta días calendario a una fecha AAAA-MM-DD operando en UTC puro. */
export function sumarDiasFechaISO(fechaISO: string, dias: number): string {
  if (!esFechaISOValida(fechaISO)) {
    throw new Error(`Fecha inválida: se esperaba AAAA-MM-DD y se recibió "${fechaISO}".`);
  }

  const [anio, mes, dia] = parsearPartesISO(fechaISO);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia + Math.trunc(dias)));
  return formatearUTC(fecha);
}

/** Calcula la diferencia entera en días calendario (`finISO - inicioISO`). */
export function diferenciaDiasCalendario(inicioISO: string, finISO: string): number {
  if (!esFechaISOValida(inicioISO)) {
    throw new Error(`Fecha de inicio inválida: "${inicioISO}".`);
  }
  if (!esFechaISOValida(finISO)) {
    throw new Error(`Fecha de fin inválida: "${finISO}".`);
  }

  const [a1, m1, d1] = parsearPartesISO(inicioISO);
  const [a2, m2, d2] = parsearPartesISO(finISO);
  const utcInicio = Date.UTC(a1, m1 - 1, d1);
  const utcFin = Date.UTC(a2, m2 - 1, d2);
  return Math.round((utcFin - utcInicio) / MILISEGUNDOS_POR_DIA);
}

/** Formatea una fecha AAAA-MM-DD a DD/MM/AAAA; devuelve "" si es inválida. */
export function formatearFechaDDMMAAAA(fechaISO: string): string {
  if (!esFechaISOValida(fechaISO)) {
    return '';
  }
  const [anio, mes, dia] = fechaISO.split('-');
  return `${dia}/${mes}/${anio}`;
}

/** Formatea una marca de tiempo Unix (ms) a DD/MM/AAAA en hora local. */
export function formatearTimestampDDMMAAAA(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) {
    return '';
  }
  const fecha = new Date(timestampMs);
  if (Number.isNaN(fecha.getTime())) {
    return '';
  }
  return `${pad2(fecha.getDate())}/${pad2(fecha.getMonth() + 1)}/${pad4(fecha.getFullYear())}`;
}

/** Formatea una marca de tiempo Unix (ms) a DD/MM/AAAA HH:mm en hora local. */
export function formatearFechaHoraDDMMAAAA(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) {
    return '';
  }
  const fecha = new Date(timestampMs);
  if (Number.isNaN(fecha.getTime())) {
    return '';
  }
  return `${pad2(fecha.getDate())}/${pad2(fecha.getMonth() + 1)}/${pad4(fecha.getFullYear())} ${pad2(fecha.getHours())}:${pad2(fecha.getMinutes())}`;
}

/**
 * Parsea y valida estrictamente una fecha DD/MM/AAAA (incluyendo días por mes
 * y años bisiestos). Retorna AAAA-MM-DD o `null` si es inválida.
 */
export function parsearFechaDDMMAAAAaISO(texto: string): string | null {
  if (typeof texto !== 'string') {
    return null;
  }
  const limpio = texto.trim();
  if (!PATRON_FECHA_DDMMAAAA.test(limpio)) {
    return null;
  }

  const [diaTexto, mesTexto, anioTexto] = limpio.split('/');
  const anio = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  if (anio < 100) {
    // Evita el mapeo especial 0..99 -> 1900..1999 de Date.UTC.
    return null;
  }

  const fechaISO = `${pad4(anio)}-${pad2(mes)}-${pad2(dia)}`;
  return esFechaISOValida(fechaISO) ? fechaISO : null;
}

/** Verifica si una cadena representa una fecha válida en formato DD/MM/AAAA. */
export function esFechaDDMMAAAAValida(texto: string): boolean {
  return parsearFechaDDMMAAAAaISO(texto) !== null;
}
