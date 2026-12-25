import { calcularRecompensaMision } from '../../domain/recompensas';
import type { Dificultad, Prioridad } from '../../domain/tipos';
import { LIMITES_TEXTO, validarTextoCampo } from '../../domain/validacion';

/** Borrador temporal de una misión durante el flujo de planificación guiada. */
export interface BorradorMisionPlanificacion {
  idLocal: string;
  titulo: string;
  prioridad: Prioridad;
  dificultad: Dificultad;
}

/** Resultado discriminado al intentar añadir un objetivo al borrador. */
export type ResultadoAgregarObjetivo =
  | { ok: true; lista: BorradorMisionPlanificacion[] }
  | { ok: false; error: string };

/** Totales de recompensa estimados para un lote de borradores. */
export interface ResumenRecompensasLote {
  cantidad: number;
  xpTotal: number;
  monedasTotal: number;
  vinculoGuiaTotal: number;
}

/**
 * Valida y agrega un objetivo al final de la lista de borradores sin mutar la entrada.
 * Se crea con prioridad `'normal'` y dificultad `'media'` por defecto.
 */
export function agregarObjetivoBorrador(
  lista: readonly BorradorMisionPlanificacion[],
  titulo: string,
  idLocal: string,
): ResultadoAgregarObjetivo {
  const validacion = validarTextoCampo(titulo, {
    max: LIMITES_TEXTO.tituloMision,
    etiqueta: 'título de la misión',
    requerido: true,
  });

  if (!validacion.ok) {
    return {
      ok: false,
      error: validacion.error ?? 'Escribí un título válido para la misión.',
    };
  }

  const nuevo: BorradorMisionPlanificacion = {
    idLocal,
    titulo: validacion.valorLimpio,
    prioridad: 'normal',
    dificultad: 'media',
  };

  return {
    ok: true,
    lista: [...lista, nuevo],
  };
}

/** Elimina el borrador con el identificador local indicado sin mutar la entrada. */
export function eliminarObjetivoBorrador(
  lista: readonly BorradorMisionPlanificacion[],
  idLocal: string,
): BorradorMisionPlanificacion[] {
  return lista.filter((item) => item.idLocal !== idLocal);
}

/** Alterna la prioridad del borrador indicado entre `'normal'` y `'del_dia'`. */
export function alternarPrioridadBorrador(
  lista: readonly BorradorMisionPlanificacion[],
  idLocal: string,
): BorradorMisionPlanificacion[] {
  return lista.map((item) => {
    if (item.idLocal !== idLocal) {
      return item;
    }
    return {
      ...item,
      prioridad: item.prioridad === 'del_dia' ? 'normal' : 'del_dia',
    };
  });
}

/** Actualiza la dificultad estimada del borrador indicado sin mutar la entrada. */
export function cambiarDificultadBorrador(
  lista: readonly BorradorMisionPlanificacion[],
  idLocal: string,
  dificultad: Dificultad,
): BorradorMisionPlanificacion[] {
  return lista.map((item) => {
    if (item.idLocal !== idLocal) {
      return item;
    }
    return {
      ...item,
      dificultad,
    };
  });
}

/** Calcula los totales de XP, monedas y vínculo con la Guía para todo el lote. */
export function calcularResumenRecompensasLote(
  lista: readonly BorradorMisionPlanificacion[],
): ResumenRecompensasLote {
  let xpTotal = 0;
  let monedasTotal = 0;
  let vinculoGuiaTotal = 0;

  for (const item of lista) {
    const recompensa = calcularRecompensaMision(item.dificultad, item.prioridad);
    xpTotal += recompensa.xp;
    monedasTotal += recompensa.monedas;
    vinculoGuiaTotal += recompensa.puntosVinculoGuia;
  }

  return {
    cantidad: lista.length,
    xpTotal,
    monedasTotal,
    vinculoGuiaTotal,
  };
}
