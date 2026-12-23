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
  | 'historial';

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

const IDS_VALIDOS = new Set<string>(VISTAS.map((vista) => vista.id));

function leerVistaDesdeHash(): IdVista {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (IDS_VALIDOS.has(hash)) {
    return hash as IdVista;
  }
  return 'pueblo';
}

/**
 * Sincroniza la vista activa con `location.hash` usando el formato `#/<id>`.
 * Si el hash está vacío o no coincide con una vista válida, devuelve `'pueblo'`.
 */
export function useVistaActual(): IdVista {
  const [vista, setVista] = useState<IdVista>(() => leerVistaDesdeHash());

  useEffect(() => {
    const manejarCambioHash = () => {
      setVista(leerVistaDesdeHash());
    };
    window.addEventListener('hashchange', manejarCambioHash);
    return () => window.removeEventListener('hashchange', manejarCambioHash);
  }, []);

  return vista;
}
