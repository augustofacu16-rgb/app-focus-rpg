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
