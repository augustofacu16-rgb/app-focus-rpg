import { createContext, useContext } from 'react';

/** Tono semántico visual y de accesibilidad para un aviso flotante. */
export type TonoAviso =
  | 'info'
  | 'exito'
  | 'xp'
  | 'vinculo'
  | 'restauracion'
  | 'alerta'
  | 'error';

/** Representación interna de un aviso flotante activo en pantalla. */
export interface AvisoFlotanteItem {
  id: string;
  titulo: string;
  detalle?: string;
  tono: TonoAviso;
  /** Milisegundos antes del autocierre (0 = persistente hasta cerrar manualmente). */
  duracionMs: number;
}

/** Datos requeridos para emitir un nuevo aviso flotante. */
export interface NuevoAviso {
  titulo: string;
  detalle?: string;
  tono?: TonoAviso;
  duracionMs?: number;
}

/** Contrato público expuesto por el proveedor global de avisos. */
export interface ValorContextoAvisos {
  avisos: readonly AvisoFlotanteItem[];
  mostrarAviso: (aviso: NuevoAviso) => string;
  cerrarAviso: (id: string) => void;
  limpiarAvisos: () => void;
}

/** Cantidad máxima de avisos visibles simultáneamente. */
export const MAX_AVISOS_VISIBLES = 4;

/** Acciones admitidas por el reductor de avisos. */
export type AccionAvisos =
  | { tipo: 'agregar'; aviso: AvisoFlotanteItem }
  | { tipo: 'cerrar'; id: string }
  | { tipo: 'limpiar' };

/** Reduce la pila de avisos manteniendo como máximo MAX_AVISOS_VISIBLES elementos. */
export function reducirAvisos(
  estado: readonly AvisoFlotanteItem[],
  accion: AccionAvisos,
): AvisoFlotanteItem[] {
  switch (accion.tipo) {
    case 'agregar': {
      const sinDuplicado = estado.filter((item) => item.id !== accion.aviso.id);
      return [...sinDuplicado, accion.aviso].slice(-MAX_AVISOS_VISIBLES);
    }
    case 'cerrar':
      return estado.filter((item) => item.id !== accion.id);
    case 'limpiar':
      return [];
  }
}

/** Contexto React compartido para emitir y gestionar avisos flotantes. */
export const ContextoAvisos = createContext<ValorContextoAvisos | null>(null);

/** Hook para consumir el sistema de avisos flotantes dentro de `ProveedorAvisos`. */
export function useAvisos(): ValorContextoAvisos {
  const contexto = useContext(ContextoAvisos);
  if (!contexto) {
    throw new Error('useAvisos debe utilizarse dentro de un ProveedorAvisos.');
  }
  return contexto;
}
