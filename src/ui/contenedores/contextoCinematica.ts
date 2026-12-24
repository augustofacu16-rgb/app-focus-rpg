import { createContext, useContext } from 'react';
import type { Cinematica } from '../../domain/cinematicas';
import type { MotivoCierreCinematica } from './ReproductorCinematica';

/** Opciones opcionales al solicitar la reproducción de una cinemática. */
export interface OpcionesReproducirCinematica {
  forzar?: boolean;
  onFinalizar?: (motivo: MotivoCierreCinematica) => void;
}

/** Contrato expuesto por el proveedor global de cinemáticas. */
export interface ValorContextoCinematica {
  reproducirCinematica: (
    id: string,
    opciones?: OpcionesReproducirCinematica,
  ) => boolean;
  cerrarCinematica: () => void;
  cinematicaActiva: Cinematica | null;
  cinematicasDisponibles: readonly Cinematica[];
}

/** Contexto React para controlar el reproductor global de cinemáticas. */
export const ContextoCinematica = createContext<ValorContextoCinematica | null>(
  null,
);

/** Hook para acceder al reproductor de cinemáticas dentro de `ProveedorCinematica`. */
export function useCinematica(): ValorContextoCinematica {
  const contexto = useContext(ContextoCinematica);
  if (!contexto) {
    throw new Error(
      'useCinematica debe utilizarse dentro de un ProveedorCinematica.',
    );
  }
  return contexto;
}
