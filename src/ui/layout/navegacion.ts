import { useEffect, useState } from 'react';
import {
  BookOpen,
  Castle,
  History,
  ListTodo,
  Timer,
  Users,
  type LucideIcon,
} from 'lucide-react';

/** Identificadores de las vistas principales de la aplicación. */
export type IdVista =
  | 'pueblo'
  | 'misiones'
  | 'expedicion'
  | 'aventureros'
  | 'biblioteca'
  | 'historial'
  | 'campana';

/** Vista activa en pantalla, incluyendo el estado de error 404. */
export type VistaActiva = IdVista | 'no-encontrada';

/** Estado resuelto de la ruta actual desde `location.hash`. */
export interface EstadoRuta {
  vista: VistaActiva;
  rutaInvalida: string | null;
}

/** Metadatos de navegación para cada vista. */
export interface DefinicionVista {
  id: IdVista;
  etiqueta: string;
  icono: LucideIcon;
}

/** Lista ordenada de vistas accesibles desde el marco principal. */
export const VISTAS: readonly DefinicionVista[] = [
  { id: 'pueblo', etiqueta: 'Pueblo', icono: Castle },
  { id: 'misiones', etiqueta: 'Misiones', icono: ListTodo },
  { id: 'expedicion', etiqueta: 'Expedición', icono: Timer },
  { id: 'aventureros', etiqueta: 'Aventureros', icono: Users },
  { id: 'biblioteca', etiqueta: 'Biblioteca', icono: BookOpen },
  { id: 'historial', etiqueta: 'Historial', icono: History },
];

const IDS_VALIDOS = new Set<string>([
  ...VISTAS.map((vista) => vista.id),
  'campana',
]);
const ETIQUETAS_POR_VISTA = new Map<IdVista, string>([
  ...VISTAS.map((vista) => [vista.id, vista.etiqueta] as const),
  ['campana', 'Campaña'],
]);
const ANCLAS_INTERNAS = new Set<string>(['contenido-principal']);

/**
 * Indica si la vista actual debe mostrarse en modo inmersivo a pantalla completa
 * (sin barra de cabecera móvil ni contenedor con ancho máximo).
 */
export function esVistaInmersiva(vista: VistaActiva): boolean {
  return vista === 'pueblo' || vista === 'biblioteca';
}

/**
 * Extrae un parámetro de consulta del segmento posterior a `?` dentro de `location.hash`.
 * Aplica `trim()` y devuelve `null` si está ausente o vacío.
 */
export function extraerParametroHash(
  hash: string,
  clave: string,
): string | null {
  const indiceConsulta = hash.indexOf('?');
  if (indiceConsulta === -1) {
    return null;
  }

  const parametros = new URLSearchParams(hash.slice(indiceConsulta + 1));
  const crudo = parametros.get(clave);
  if (crudo === null) {
    return null;
  }

  const limpio = crudo.trim();
  return limpio.length > 0 ? limpio : null;
}

/**
 * Resuelve un hash de URL en una vista válida o en el estado `'no-encontrada'`.
 * - Hash vacío, `#` o `#/` -> `'pueblo'`.
 * - Anclas internas (ej. `#contenido-principal`) -> `null` (no alteran la vista).
 * - Cualquier otra ruta no registrada -> `'no-encontrada'` con la ruta recibida.
 */
export function resolverRuta(rawHash: string): EstadoRuta | null {
  const sinNumeral = rawHash.replace(/^#/, '');
  if (ANCLAS_INTERNAS.has(sinNumeral)) {
    return null;
  }

  const ruta = sinNumeral.replace(/^\//, '').split('?')[0].trim();
  if (ruta === '') {
    return { vista: 'pueblo', rutaInvalida: null };
  }

  if (IDS_VALIDOS.has(ruta)) {
    return { vista: ruta as IdVista, rutaInvalida: null };
  }

  return { vista: 'no-encontrada', rutaInvalida: ruta };
}

function leerRutaInicial(): EstadoRuta {
  return resolverRuta(window.location.hash) ?? {
    vista: 'pueblo',
    rutaInvalida: null,
  };
}

function obtenerTituloDocumento(vista: VistaActiva): string {
  if (vista === 'no-encontrada') {
    return 'Página no encontrada (404) | Focus RPG';
  }
  const etiqueta = ETIQUETAS_POR_VISTA.get(vista);
  return etiqueta ? `${etiqueta} | Focus RPG` : 'Focus RPG';
}

/**
 * Sincroniza la ruta activa con `location.hash` usando el formato `#/<id>`
 * y actualiza el título del documento en cada transición.
 */
export function useRutaActual(): EstadoRuta {
  const [ruta, setRuta] = useState<EstadoRuta>(() => leerRutaInicial());

  useEffect(() => {
    const manejarCambioHash = () => {
      const siguiente = resolverRuta(window.location.hash);
      if (siguiente !== null) {
        setRuta(siguiente);
      }
    };
    window.addEventListener('hashchange', manejarCambioHash);
    return () => window.removeEventListener('hashchange', manejarCambioHash);
  }, []);

  useEffect(() => {
    document.title = obtenerTituloDocumento(ruta.vista);
  }, [ruta.vista]);

  return ruta;
}
