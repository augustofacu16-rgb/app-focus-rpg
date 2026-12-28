/** Duración mínima permitida para el temporizador de lectura en la mesa (en minutos). */
export const MIN_MINUTOS_LECTURA = 5;

/** Duración máxima permitida para el temporizador de lectura en la mesa (en minutos). */
export const MAX_MINUTOS_LECTURA = 180;

/** Incremento/decremento por paso del selector de temporizador de lectura (en minutos). */
export const PASO_MINUTOS_LECTURA = 5;

/** Clave de `localStorage` usada para persistir el temporizador de lectura activo. */
export const CLAVE_TEMPORIZADOR_LECTURA = 'focus-rpg:temporizador-lectura';

/** Datos persistidos de una sesión de lectura cronometrada en curso. */
export interface SesionLecturaCronometrada {
  libroId: number;
  iniciadaEn: number;
  duracionObjetivoMs?: number;
}

/** Estado calculado en tiempo real para una sesión de lectura cronometrada. */
export interface EstadoTemporizadorLectura {
  transcurridoMs: number;
  restanteMs?: number;
  porcentaje?: number;
  objetivoAlcanzado: boolean;
  minutosSugeridos: number;
}

function obtenerAlmacenamientoLocal(): Storage | null {
  if (typeof globalThis === 'undefined') {
    return null;
  }
  try {
    const storage = globalThis.localStorage;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function validarSesionLecturaCronometrada(
  candidato: unknown,
): SesionLecturaCronometrada | null {
  if (typeof candidato !== 'object' || candidato === null || Array.isArray(candidato)) {
    return null;
  }

  const registro = candidato as Record<string, unknown>;
  const { libroId, iniciadaEn, duracionObjetivoMs } = registro;

  if (typeof libroId !== 'number' || !Number.isInteger(libroId) || libroId < 1) {
    return null;
  }
  if (
    typeof iniciadaEn !== 'number' ||
    !Number.isFinite(iniciadaEn) ||
    iniciadaEn < 0
  ) {
    return null;
  }

  if (duracionObjetivoMs !== undefined) {
    if (
      typeof duracionObjetivoMs !== 'number' ||
      !Number.isFinite(duracionObjetivoMs) ||
      duracionObjetivoMs <= 0
    ) {
      return null;
    }
    return { libroId, iniciadaEn, duracionObjetivoMs };
  }

  return { libroId, iniciadaEn };
}

/**
 * Lee y valida el temporizador de lectura almacenado en `localStorage`.
 * Devuelve `null` si no existe, el JSON está corrupto o el almacenamiento no está disponible.
 */
export function leerTemporizadorLectura(): SesionLecturaCronometrada | null {
  const storage = obtenerAlmacenamientoLocal();
  if (!storage) {
    return null;
  }

  try {
    const crudo = storage.getItem(CLAVE_TEMPORIZADOR_LECTURA);
    if (!crudo) {
      return null;
    }
    const parseado: unknown = JSON.parse(crudo);
    return validarSesionLecturaCronometrada(parseado);
  } catch {
    return null;
  }
}

/** Persiste en `localStorage` la sesión de lectura cronometrada sin lanzar si está bloqueado. */
export function guardarTemporizadorLectura(
  sesion: SesionLecturaCronometrada,
): void {
  const validada = validarSesionLecturaCronometrada(sesion);
  if (!validada) {
    return;
  }
  const storage = obtenerAlmacenamientoLocal();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(CLAVE_TEMPORIZADOR_LECTURA, JSON.stringify(validada));
  } catch {
    // Silencioso si el almacenamiento está bloqueado o sin cuota.
  }
}

/** Elimina el temporizador de lectura guardado sin lanzar si el almacenamiento no está disponible. */
export function limpiarTemporizadorLectura(): void {
  const storage = obtenerAlmacenamientoLocal();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(CLAVE_TEMPORIZADOR_LECTURA);
  } catch {
    // Silencioso si el almacenamiento está bloqueado.
  }
}

/** Calcula tiempo transcurrido, restante opcional, progreso y minutos sugeridos (mínimo 1). */
export function calcularEstadoTemporizadorLectura(
  sesion: SesionLecturaCronometrada,
  ahoraMs: number,
): EstadoTemporizadorLectura {
  const ahoraSeguro = Number.isFinite(ahoraMs) ? ahoraMs : sesion.iniciadaEn;
  const transcurridoMs = Math.max(0, ahoraSeguro - sesion.iniciadaEn);
  const minutosSugeridos = Math.max(1, Math.round(transcurridoMs / 60_000));

  if (
    sesion.duracionObjetivoMs !== undefined &&
    Number.isFinite(sesion.duracionObjetivoMs) &&
    sesion.duracionObjetivoMs > 0
  ) {
    const restanteMs = Math.max(0, sesion.duracionObjetivoMs - transcurridoMs);
    const porcentaje = Math.min(
      100,
      (transcurridoMs / sesion.duracionObjetivoMs) * 100,
    );
    return {
      transcurridoMs,
      restanteMs,
      porcentaje,
      objetivoAlcanzado: transcurridoMs >= sesion.duracionObjetivoMs,
      minutosSugeridos,
    };
  }

  return {
    transcurridoMs,
    objetivoAlcanzado: false,
    minutosSugeridos,
  };
}

/**
 * Ajusta los minutos seleccionados del temporizador de lectura sumando `delta`
 * y acotando el resultado dentro del rango permitido (`MIN_MINUTOS_LECTURA`..`MAX_MINUTOS_LECTURA`).
 */
export function ajustarMinutosTemporizadorLectura(
  actual: number,
  delta: number,
): number {
  const base = Number.isFinite(actual)
    ? Math.round(actual)
    : MIN_MINUTOS_LECTURA;
  const cambio = Number.isFinite(delta) ? Math.round(delta) : 0;
  return Math.min(
    MAX_MINUTOS_LECTURA,
    Math.max(MIN_MINUTOS_LECTURA, base + cambio),
  );
}

/**
 * Calcula cuántas páginas se avanzaron en una sesión a partir de la página
 * previa del libro y la página final ingresada al cerrar la lectura.
 */
export function calcularPaginasLeidasHasta(
  paginaActual: number,
  paginaFinal: number,
  paginasTotales?: number,
): { ok: boolean; paginasLeidas: number; error?: string } {
  const actualSeguro =
    Number.isFinite(paginaActual) && paginaActual >= 0
      ? Math.trunc(paginaActual)
      : 0;

  if (!Number.isFinite(paginaFinal) || !Number.isInteger(paginaFinal)) {
    return {
      ok: false,
      paginasLeidas: 0,
      error: 'Ingresá un número entero válido para la página alcanzada.',
    };
  }

  if (paginaFinal < actualSeguro) {
    return {
      ok: false,
      paginasLeidas: 0,
      error: `La página alcanzada debe ser mayor o igual a tu página actual (${actualSeguro}).`,
    };
  }

  if (
    paginasTotales !== undefined &&
    Number.isFinite(paginasTotales) &&
    paginasTotales > 0 &&
    paginaFinal > paginasTotales
  ) {
    return {
      ok: false,
      paginasLeidas: 0,
      error: `La página alcanzada no puede superar el total del libro (${paginasTotales}).`,
    };
  }

  return {
    ok: true,
    paginasLeidas: paginaFinal - actualSeguro,
  };
}
