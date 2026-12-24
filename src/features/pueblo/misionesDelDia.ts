import { obtenerFechaLocalISO } from '../../domain/fechas';
import type { EstadoMision, Mision } from '../../domain/tipos';

/** Resumen filtrado y ordenado de las misiones relevantes para la jornada actual. */
export interface ResumenMisionesDelDia {
  misiones: Mision[];
  pendientes: number;
  completadas: number;
  pospuestas: number;
}

const ORDEN_ESTADO: Record<EstadoMision, number> = {
  pendiente: 0,
  pospuesta: 1,
  completada: 2,
};

function perteneceAlResumenDelDia(mision: Mision, hoyISO: string): boolean {
  if (mision.estado === 'pendiente') {
    return mision.fecha <= hoyISO;
  }
  if (mision.estado === 'pospuesta') {
    return true;
  }
  const fechaCierre = mision.completadaEn
    ? obtenerFechaLocalISO(new Date(mision.completadaEn))
    : mision.fecha;
  return fechaCierre === hoyISO || mision.fecha === hoyISO;
}

/**
 * Obtiene las misiones del día actual para el panel del pueblo:
 * - Pendientes de hoy o vencidas (`fecha <= hoyISO`).
 * - Completadas cuya fecha asignada o fecha de cierre local corresponda a `hoyISO`.
 * - Pospuestas vigentes para visibilizar su estado y fecha.
 *
 * Excluye pendientes futuras y completadas de jornadas anteriores.
 */
export function obtenerMisionesDelDia(
  misiones: readonly Mision[],
  hoyISO: string,
): ResumenMisionesDelDia {
  const ordenadas = misiones
    .filter((mision) => perteneceAlResumenDelDia(mision, hoyISO))
    .toSorted((a, b) => {
      const difEstado = ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado];
      if (difEstado !== 0) {
        return difEstado;
      }
      const prioA = a.prioridad === 'del_dia' ? 0 : 1;
      const prioB = b.prioridad === 'del_dia' ? 0 : 1;
      if (prioA !== prioB) {
        return prioA - prioB;
      }
      if (a.fecha !== b.fecha) {
        return a.fecha.localeCompare(b.fecha);
      }
      return b.creadaEn - a.creadaEn;
    });

  let pendientes = 0;
  let completadas = 0;
  let pospuestas = 0;

  for (const mision of ordenadas) {
    if (mision.estado === 'pendiente') {
      pendientes += 1;
    } else if (mision.estado === 'completada') {
      completadas += 1;
    } else if (mision.estado === 'pospuesta') {
      pospuestas += 1;
    }
  }

  return {
    misiones: ordenadas,
    pendientes,
    completadas,
    pospuestas,
  };
}
