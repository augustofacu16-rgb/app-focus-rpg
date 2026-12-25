import { useSyncExternalStore } from 'react';
import type { ResultadoFinalizarExpedicion } from '../../db/operaciones';

/** Resumen persistible del último cierre de expedición pendiente de mostrar en la vista. */
export interface ResumenCierreExpedicion {
  expedicionId: number;
  actividad: string;
  misionId?: number;
  personajesIds: string[];
  resultado: ResultadoFinalizarExpedicion;
}

const CLAVE_SESSION_STORAGE = 'focus-rpg:resumen-cierre-expedicion';

const oyentes = new Set<() => void>();
const cierreEnCurso = new Set<number>();
const notificadas = new Set<number>();

let estadoCargado = false;
let resumenPendiente: ResumenCierreExpedicion | null = null;

function esResumenValido(valor: unknown): valor is ResumenCierreExpedicion {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }
  const candidato = valor as Partial<ResumenCierreExpedicion>;
  return (
    typeof candidato.expedicionId === 'number' &&
    Number.isInteger(candidato.expedicionId) &&
    typeof candidato.actividad === 'string' &&
    Array.isArray(candidato.personajesIds) &&
    candidato.personajesIds.every((id) => typeof id === 'string') &&
    typeof candidato.resultado === 'object' &&
    candidato.resultado !== null
  );
}

function leerDesdeSessionStorage(): ResumenCierreExpedicion | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const crudo = window.sessionStorage.getItem(CLAVE_SESSION_STORAGE);
    if (!crudo) {
      return null;
    }
    const parsed: unknown = JSON.parse(crudo);
    if (!esResumenValido(parsed)) {
      window.sessionStorage.removeItem(CLAVE_SESSION_STORAGE);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function escribirEnSessionStorage(
  resumen: ResumenCierreExpedicion | null,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (resumen === null) {
      window.sessionStorage.removeItem(CLAVE_SESSION_STORAGE);
    } else {
      window.sessionStorage.setItem(
        CLAVE_SESSION_STORAGE,
        JSON.stringify(resumen),
      );
    }
  } catch {
    // Si sessionStorage no está disponible o está lleno, el estado en memoria sigue operando.
  }
}

function asegurarEstadoInicial(): void {
  if (!estadoCargado) {
    estadoCargado = true;
    resumenPendiente = leerDesdeSessionStorage();
  }
}

function notificarOyentes(): void {
  for (const oyente of oyentes) {
    oyente();
  }
}

function suscribirResumen(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** Devuelve el resumen de cierre pendiente actual (hidratando de forma segura desde sessionStorage). */
export function obtenerResumenCierrePendiente(): ResumenCierreExpedicion | null {
  asegurarEstadoInicial();
  return resumenPendiente;
}

/** Guarda el resumen del último cierre de expedición y notifica a las vistas suscriptas. */
export function guardarResumenCierrePendiente(
  resumen: ResumenCierreExpedicion,
): void {
  estadoCargado = true;
  resumenPendiente = resumen;
  escribirEnSessionStorage(resumen);
  notificarOyentes();
}

/** Descarta el resumen de cierre pendiente tanto en memoria como en sessionStorage. */
export function limpiarResumenCierrePendiente(): void {
  estadoCargado = true;
  if (resumenPendiente === null) {
    escribirEnSessionStorage(null);
    return;
  }
  resumenPendiente = null;
  escribirEnSessionStorage(null);
  notificarOyentes();
}

/** Hook reactivo para observar el resumen de cierre pendiente de la última expedición. */
export function useResumenCierrePendiente(): ResumenCierreExpedicion | null {
  return useSyncExternalStore(
    suscribirResumen,
    obtenerResumenCierrePendiente,
    () => null,
  );
}

/**
 * Marca una expedición como en proceso de cierre.
 * Devuelve `false` si ya existe un cierre en curso para ese `expedicionId`.
 */
export function intentarMarcarCierreEnCurso(expedicionId: number): boolean {
  if (cierreEnCurso.has(expedicionId)) {
    return false;
  }
  cierreEnCurso.add(expedicionId);
  return true;
}

/** Libera la marca de cierre en curso para permitir reintentos tras un error. */
export function desmarcarCierreEnCurso(expedicionId: number): void {
  cierreEnCurso.delete(expedicionId);
}

/**
 * Marca una expedición como ya notificada en la sesión actual.
 * Devuelve `false` si ya fue notificada previamente.
 */
export function intentarMarcarNotificada(expedicionId: number): boolean {
  if (notificadas.has(expedicionId)) {
    return false;
  }
  notificadas.add(expedicionId);
  return true;
}

/** Reinicia el estado en memoria y las marcas de deduplicación (uso exclusivo en pruebas). */
export function reiniciarEstadoCierrePruebas(): void {
  estadoCargado = false;
  resumenPendiente = null;
  cierreEnCurso.clear();
  notificadas.clear();
  escribirEnSessionStorage(null);
  notificarOyentes();
}
