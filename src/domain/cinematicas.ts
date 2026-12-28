import {
  RESPALDO_NOMBRE_JUGADOR,
  interpolarNombreJugador,
} from './interpolacionTexto';

export { RESPALDO_NOMBRE_JUGADOR };

/** Posición horizontal disponible para ubicar un personaje en escena. */
export type PosicionEscenaCinematica = 'izquierda' | 'centro' | 'derecha';

/** Tipo de transición visual aplicada al cambiar el fondo de un paso. */
export type TransicionFondoCinematica = 'corte' | 'fundido';

/** Categoría narrativa o funcional de una cinemática dentro del catálogo. */
export type CategoriaCinematica =
  | 'introduccion'
  | 'vinculo'
  | 'edificio'
  | 'evento'
  | 'demo';

/** Configuración de un personaje visible en pantalla durante un paso. */
export interface PersonajeEnEscena {
  personajeId: string;
  expresion?: string;
  posicion: PosicionEscenaCinematica;
}

/** Paso individual de una cinemática estilo novela visual. */
export interface PasoCinematica {
  id: string;
  fondo?: string;
  transicionFondo?: TransicionFondoCinematica;
  hablanteId: string | null;
  expresionHablante?: string;
  texto: string;
  personajesEnPantalla: readonly PersonajeEnEscena[];
  pausaSugeridaMs?: number;
}

/** Definición completa de una cinemática reproducible. */
export interface Cinematica {
  id: string;
  titulo: string;
  descripcion?: string;
  categoria: CategoriaCinematica;
  repetible: boolean;
  pasos: readonly PasoCinematica[];
}

/** Representación normalizada y ordenada de un actor listo para renderizar en un paso. */
export interface ActorResueltoPaso {
  personajeId: string;
  expresion?: string;
  posicion: PosicionEscenaCinematica;
  activo: boolean;
}

/** Resultado de validar la integridad estructural de una cinemática. */
export interface ResultadoValidacionCinematica {
  valida: boolean;
  errores: string[];
}

/** Posiciones válidas admitidas por el escenario de cinemáticas. */
export const POSICIONES_ESCENA_VALIDAS: readonly PosicionEscenaCinematica[] = [
  'izquierda',
  'centro',
  'derecha',
];

const TRANSICIONES_FONDO_VALIDAS: readonly TransicionFondoCinematica[] = [
  'corte',
  'fundido',
];

const ESPERA_AUTO_SUGERIDA_MIN_MS = 800;
const ESPERA_AUTO_SUGERIDA_MAX_MS = 12000;
const ESPERA_AUTO_BASE_MS = 1800;
const ESPERA_AUTO_POR_CARACTER_MS = 35;
const ESPERA_AUTO_TEXTO_MIN_MS = 2000;
const ESPERA_AUTO_TEXTO_MAX_MS = 7000;

const ORDEN_POSICION_ESCENA: Record<PosicionEscenaCinematica, number> = {
  izquierda: 0,
  centro: 1,
  derecha: 2,
};

/**
 * Calcula la espera en milisegundos antes de avanzar de paso en modo automático.
 * Si `pausaSugeridaMs` es un número finito positivo, se respeta acotado a `[800, 12000]`;
 * si no, se estima según la longitud del texto entre `2000ms` y `7000ms`.
 */
export function calcularEsperaModoAutomaticoMs(
  texto: string,
  pausaSugeridaMs?: number,
): number {
  if (
    typeof pausaSugeridaMs === 'number' &&
    Number.isFinite(pausaSugeridaMs) &&
    pausaSugeridaMs > 0
  ) {
    return Math.min(
      ESPERA_AUTO_SUGERIDA_MAX_MS,
      Math.max(ESPERA_AUTO_SUGERIDA_MIN_MS, Math.round(pausaSugeridaMs)),
    );
  }

  const longitud = typeof texto === 'string' ? texto.trim().length : 0;
  const calculada = ESPERA_AUTO_BASE_MS + longitud * ESPERA_AUTO_POR_CARACTER_MS;
  return Math.min(
    ESPERA_AUTO_TEXTO_MAX_MS,
    Math.max(ESPERA_AUTO_TEXTO_MIN_MS, calculada),
  );
}

/** Construye el identificador de evento persistido cuando se completa una cinemática. */
export function obtenerIdEventoCinematica(cinematicaId: string): string {
  return `cinematica-${cinematicaId.trim()}`;
}

/**
 * Reemplaza todas las apariciones de `{{nombreJugador}}` delegando en
 * `interpolarNombreJugador` para mantener un único contrato de interpolación.
 */
export function interpolarTextoCinematica(
  texto: string,
  nombreJugador?: string,
  respaldo = RESPALDO_NOMBRE_JUGADOR,
): string {
  return interpolarNombreJugador(texto, nombreJugador, respaldo);
}

/**
 * Resuelve el fondo efectivo para un paso heredando el último `fondo` no vacío
 * desde el índice indicado hacia el inicio de la cinemática.
 */
export function obtenerFondoEfectivoPaso(
  pasos: readonly PasoCinematica[],
  indice: number,
): string | undefined {
  if (pasos.length === 0 || indice < 0 || !Number.isFinite(indice)) {
    return undefined;
  }

  const indiceInicial = Math.min(Math.floor(indice), pasos.length - 1);
  for (let i = indiceInicial; i >= 0; i -= 1) {
    const fondo = pasos[i]?.fondo?.trim();
    if (fondo) {
      return fondo;
    }
  }

  return undefined;
}

/**
 * Normaliza los personajes visibles en un paso: deduplica conservando la primera
 * aparición, marca si el personaje es el hablante activo, aplica `expresionHablante`
 * cuando corresponde y ordena de izquierda a derecha preservando el orden original en empates.
 */
export function resolverActoresPaso(paso: PasoCinematica): ActorResueltoPaso[] {
  const vistos = new Set<string>();
  const expresionHablanteLimpia = paso.expresionHablante?.trim();
  const actoresConIndice: Array<{ actor: ActorResueltoPaso; ordenDeclaracion: number }> = [];

  paso.personajesEnPantalla.forEach((personaje, indice) => {
    if (vistos.has(personaje.personajeId)) {
      return;
    }
    vistos.add(personaje.personajeId);

    const activo = paso.hablanteId !== null && personaje.personajeId === paso.hablanteId;
    const expresionBase = personaje.expresion?.trim();
    const expresionResuelta =
      activo && expresionHablanteLimpia
        ? expresionHablanteLimpia
        : expresionBase || undefined;

    const actorResuelto: ActorResueltoPaso = {
      personajeId: personaje.personajeId,
      posicion: personaje.posicion,
      activo,
      ...(expresionResuelta ? { expresion: expresionResuelta } : {}),
    };

    actoresConIndice.push({
      actor: actorResuelto,
      ordenDeclaracion: indice,
    });
  });

  actoresConIndice.sort((a, b) => {
    const ordenA = ORDEN_POSICION_ESCENA[a.actor.posicion] ?? Number.MAX_SAFE_INTEGER;
    const ordenB = ORDEN_POSICION_ESCENA[b.actor.posicion] ?? Number.MAX_SAFE_INTEGER;
    if (ordenA !== ordenB) {
      return ordenA - ordenB;
    }
    return a.ordenDeclaracion - b.ordenDeclaracion;
  });

  return actoresConIndice.map((item) => item.actor);
}

/** Valida que una cinemática cumpla todas las invariantes de estructura y contenido. */
export function validarCinematica(cinematica: Cinematica): ResultadoValidacionCinematica {
  const errores: string[] = [];

  if (typeof cinematica.id !== 'string' || cinematica.id.trim().length === 0) {
    errores.push('La cinemática debe tener un identificador (id) no vacío.');
  }

  if (typeof cinematica.titulo !== 'string' || cinematica.titulo.trim().length === 0) {
    errores.push('La cinemática debe tener un título no vacío.');
  }

  const pasos = Array.isArray(cinematica.pasos)
    ? (cinematica.pasos as readonly PasoCinematica[])
    : [];

  if (pasos.length === 0) {
    errores.push('La cinemática debe contener al menos un paso.');
    return { valida: false, errores };
  }

  const idsPasos = new Set<string>();

  pasos.forEach((paso, indicePaso) => {
    const numeroPaso = indicePaso + 1;
    const idPasoLimpio = typeof paso.id === 'string' ? paso.id.trim() : '';

    if (!idPasoLimpio) {
      errores.push(`El paso ${numeroPaso} debe tener un identificador (id) no vacío.`);
    } else if (idsPasos.has(idPasoLimpio)) {
      errores.push(`El identificador de paso "${idPasoLimpio}" está duplicado en el paso ${numeroPaso}.`);
    } else {
      idsPasos.add(idPasoLimpio);
    }

    const etiquetaPaso = idPasoLimpio ? `paso "${idPasoLimpio}"` : `paso ${numeroPaso}`;

    if (typeof paso.texto !== 'string' || paso.texto.trim().length === 0) {
      errores.push(`El ${etiquetaPaso} debe tener un texto no vacío.`);
    }

    if (
      paso.transicionFondo !== undefined &&
      !TRANSICIONES_FONDO_VALIDAS.includes(paso.transicionFondo)
    ) {
      errores.push(
        `El ${etiquetaPaso} tiene una transición de fondo inválida: "${String(paso.transicionFondo)}".`,
      );
    }

    if (
      paso.pausaSugeridaMs !== undefined &&
      (typeof paso.pausaSugeridaMs !== 'number' ||
        !Number.isFinite(paso.pausaSugeridaMs) ||
        paso.pausaSugeridaMs < 0)
    ) {
      errores.push(
        `El ${etiquetaPaso} tiene una pausaSugeridaMs inválida: debe ser un número finito mayor o igual a 0.`,
      );
    }

    const personajesEnPaso = new Set<string>();

    paso.personajesEnPantalla.forEach((actor, indiceActor) => {
      const personajeIdLimpio =
        typeof actor.personajeId === 'string' ? actor.personajeId.trim() : '';

      if (!personajeIdLimpio) {
        errores.push(
          `El ${etiquetaPaso} incluye un personaje sin personajeId válido en la posición ${indiceActor + 1}.`,
        );
      } else if (personajesEnPaso.has(personajeIdLimpio)) {
        errores.push(
          `El ${etiquetaPaso} repite el personaje "${personajeIdLimpio}" dentro de personajesEnPantalla.`,
        );
      } else {
        personajesEnPaso.add(personajeIdLimpio);
      }

      if (!POSICIONES_ESCENA_VALIDAS.includes(actor.posicion)) {
        errores.push(
          `El ${etiquetaPaso} tiene una posición inválida ("${String(actor.posicion)}") para el personaje "${personajeIdLimpio || `#${indiceActor + 1}`}".`,
        );
      }
    });
  });

  return {
    valida: errores.length === 0,
    errores,
  };
}
