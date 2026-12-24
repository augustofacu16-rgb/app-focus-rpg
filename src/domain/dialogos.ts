import dialogosContenido from '../content/dialogos.json';
import personajesContenido from '../content/personajes.json';
import { interpolarNombreJugador } from './interpolacionTexto';

/** Eventos narrativos con guiones contextuales disponibles en el catálogo de diálogos. */
export type EventoDialogo =
  | 'misionCompletada'
  | 'expedicionIniciada'
  | 'expedicionCompletada'
  | 'expedicionInterrumpida'
  | 'lecturaRegistrada'
  | 'libroCompletado'
  | 'bibliotecaRestaurada'
  | 'subidaNivel'
  | 'subidaVinculo';

/** Entrada cruda de diálogo definida en `src/content/dialogos.json`. */
export interface EntradaDialogo {
  personajeId: string;
  expresion?: string;
  texto: string;
}

/** Línea de diálogo lista para renderizar con metadatos del personaje e interpolación aplicada. */
export interface LineaDialogoContextual {
  personajeId: string;
  hablante: string;
  rol?: string;
  sprite?: string;
  expresion: string;
  texto: string;
}

/** Opciones de contexto para seleccionar y personalizar una línea de diálogo. */
export interface ContextoDialogoEvento {
  personajeId?: string;
  nombreJugador?: string;
  semilla?: number;
}

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero/a',
  bibliotecaria: 'Bibliotecaria',
};

const CATALOGO_DIALOGOS = dialogosContenido as Partial<
  Record<EventoDialogo, readonly EntradaDialogo[]>
>;

/** Devuelve el nombre de archivo de sprite definido para un personaje, si existe. */
export function obtenerSpritePersonaje(personajeId: string): string | undefined {
  return personajesContenido.find((personaje) => personaje.id === personajeId)
    ?.sprite;
}

/**
 * Selecciona una línea de diálogo contextual para un evento narrativo,
 * enriqueciéndola con los metadatos del personaje e interpolando el nombre del jugador.
 */
export function obtenerDialogoEvento(
  evento: EventoDialogo,
  contexto?: ContextoDialogoEvento,
): LineaDialogoContextual | null {
  const entradas = CATALOGO_DIALOGOS[evento];
  if (!Array.isArray(entradas) || entradas.length === 0) {
    return null;
  }

  const coincidentes = contexto?.personajeId
    ? entradas.filter((entrada) => entrada.personajeId === contexto.personajeId)
    : [];
  const candidatos = coincidentes.length > 0 ? coincidentes : entradas;

  const indice =
    typeof contexto?.semilla === 'number' && Number.isFinite(contexto.semilla)
      ? Math.abs(Math.floor(contexto.semilla)) % candidatos.length
      : 0;
  const entrada = candidatos[indice];
  const personaje = personajesContenido.find(
    (item) => item.id === entrada.personajeId,
  );

  return {
    personajeId: entrada.personajeId,
    hablante: personaje?.nombre ?? entrada.personajeId,
    rol: personaje?.rol
      ? (ETIQUETAS_ROL[personaje.rol] ?? personaje.rol)
      : undefined,
    sprite: personaje?.sprite,
    expresion: entrada.expresion ?? 'neutral',
    texto: interpolarNombreJugador(entrada.texto, contexto?.nombreJugador),
  };
}
