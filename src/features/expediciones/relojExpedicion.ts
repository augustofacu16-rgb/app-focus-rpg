import { useEffect, useState } from 'react';
import {
  formatearFechaHoraDDMMAAAA,
  obtenerFechaLocalISO,
} from '../../domain/fechas';
import type { Expedicion, Mision, RegistroLectura } from '../../domain/tipos';
import { extraerParametroHash } from '../../ui/layout/navegacion';

/** Estado legible del permiso de notificaciones del navegador (OPEN-19). */
export type EstadoPermisoNotificacion =
  | 'no_disponible'
  | 'sin_configurar'
  | 'permitidas'
  | 'denegadas';

/** Tiempos derivados de una expedición activa respecto del reloj real. */
export interface TiemposExpedicion {
  transcurridoMs: number;
  restanteMs: number;
  porcentaje: number;
  finalizada: boolean;
}

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

/**
 * Formatea una duración en milisegundos como `MM:SS` o `HH:MM:SS` si alcanza 1 hora.
 * Para cuentas regresivas (`'restante'`), redondea hacia arriba para evitar mostrar
 * `00:00` durante el último segundo previo al cierre.
 */
export function formatearDuracion(
  ms: number,
  modo: 'transcurrido' | 'restante' = 'transcurrido',
): string {
  const milisegundosSeguros = Math.max(0, ms);
  const totalSegundos =
    modo === 'restante'
      ? milisegundosSeguros > 0
        ? Math.ceil(milisegundosSeguros / 1000)
        : 0
      : Math.floor(milisegundosSeguros / 1000);

  const horas = Math.floor(totalSegundos / 3600);
  const minutos = Math.floor((totalSegundos % 3600) / 60);
  const segundos = totalSegundos % 60;

  if (horas > 0) {
    return `${dosDigitos(horas)}:${dosDigitos(minutos)}:${dosDigitos(segundos)}`;
  }
  return `${dosDigitos(minutos)}:${dosDigitos(segundos)}`;
}

/** Calcula progreso exacto comparando `ahoraMs` contra el inicio persistido. */
export function calcularTiemposExpedicion(
  iniciadaEn: number,
  duracionPlanificadaMs: number,
  ahoraMs: number,
): TiemposExpedicion {
  const planificada = Math.max(0, duracionPlanificadaMs);
  const transcurridoMs = Math.max(0, ahoraMs - iniciadaEn);
  const restanteMs = Math.max(0, planificada - transcurridoMs);
  const porcentaje =
    planificada > 0 ? Math.min(100, (transcurridoMs / planificada) * 100) : 100;

  return {
    transcurridoMs,
    restanteMs,
    porcentaje,
    finalizada: transcurridoMs >= planificada,
  };
}

const PATRON_PERSONAJE_ID = /^[a-zA-Z0-9_-]+$/;
const MAX_LARGO_PERSONAJE_ID = 64;

/**
 * Extrae el parámetro `misionId` del segmento posterior a `?` dentro de `location.hash`.
 */
export function extraerMisionIdDesdeHash(hash: string): number | null {
  const crudo = extraerParametroHash(hash, 'misionId');
  if (!crudo) {
    return null;
  }

  const numero = Number(crudo);
  if (!Number.isInteger(numero) || numero < 1) {
    return null;
  }

  return numero;
}

/**
 * Extrae y valida el parámetro `personajeId` del segmento posterior a `?` dentro de `location.hash`.
 * Solo acepta identificadores seguros (`[a-zA-Z0-9_-]`) con longitud máxima de 64 caracteres.
 */
export function extraerPersonajeIdDesdeHash(hash: string): string | null {
  const limpio = extraerParametroHash(hash, 'personajeId');
  if (!limpio) {
    return null;
  }
  if (
    limpio.length > MAX_LARGO_PERSONAJE_ID ||
    !PATRON_PERSONAJE_ID.test(limpio)
  ) {
    return null;
  }
  return limpio;
}

function duracionAcreditableMs(expedicion: Expedicion): number {
  const planificada = Math.max(0, expedicion.duracionPlanificadaMs);
  if (expedicion.estado === 'interrumpida') {
    return Math.min(Math.max(0, expedicion.duracionRealMs), planificada);
  }
  return planificada;
}

/** Suma los minutos acreditados de expediciones cerradas en la fecha local indicada. */
export function calcularMinutosPreviosHoy(
  expediciones: Expedicion[],
  fechaHoyISO: string,
  excluirId?: number,
): number {
  let minutos = 0;

  for (const expedicion of expediciones) {
    if (expedicion.estado === 'activa' || expedicion.id === excluirId) {
      continue;
    }
    const fechaExpedicion = obtenerFechaLocalISO(
      new Date(expedicion.finalizadaEn ?? expedicion.iniciadaEn),
    );
    if (fechaExpedicion === fechaHoyISO) {
      minutos += duracionAcreditableMs(expedicion) / 60_000;
    }
  }

  return minutos;
}

/** Reúne las fechas locales activas para estimar la racha flexible vigente. */
export function recolectarFechasActivasExpedicion(
  misiones: Mision[],
  expediciones: Expedicion[],
  registrosLectura: RegistroLectura[],
): string[] {
  const fechas: string[] = [];

  for (const mision of misiones) {
    if (mision.estado === 'completada') {
      const fecha = mision.completadaEn
        ? obtenerFechaLocalISO(new Date(mision.completadaEn))
        : mision.fecha;
      fechas.push(fecha);
    }
  }

  for (const expedicion of expediciones) {
    if (
      (expedicion.estado === 'completada' ||
        expedicion.estado === 'interrumpida') &&
      expedicion.xpGanada > 0
    ) {
      fechas.push(
        obtenerFechaLocalISO(
          new Date(expedicion.finalizadaEn ?? expedicion.iniciadaEn),
        ),
      );
    }
  }

  for (const registro of registrosLectura) {
    fechas.push(registro.fecha);
  }

  return fechas;
}

/** Devuelve el estado actual del permiso de notificaciones Web sin lanzar excepciones. */
export function obtenerEstadoPermisoNotificacion(): EstadoPermisoNotificacion {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'no_disponible';
  }
  const permiso = Notification.permission;
  if (permiso === 'granted') {
    return 'permitidas';
  }
  if (permiso === 'denied') {
    return 'denegadas';
  }
  return 'sin_configurar';
}

/** Envía una notificación Web opcional cuando el usuario otorgó permiso explícito. */
export function notificarExpedicionLista(
  actividad: string,
  expedicionId: number,
): boolean {
  if (obtenerEstadoPermisoNotificacion() !== 'permitidas') {
    return false;
  }

  try {
    new Notification('¡Expedición completada!', {
      body: `Terminó tu sesión de enfoque: ${actividad}. Volvé a Focus RPG para ver tus recompensas.`,
      tag: `expedicion-${expedicionId}`,
    });
    return true;
  } catch {
    return false;
  }
}

/** Formatea una marca Unix en fecha local `DD/MM/AAAA HH:mm`. */
export function formatearFechaHoraLocal(timestampMs: number): string {
  return formatearFechaHoraDDMMAAAA(timestampMs);
}

/**
 * Mantiene actualizado el instante actual (`Date.now()`) cada segundo y al volver
 * a enfocar la pestaña o ventana, para recuperar siempre el tiempo real exacto.
 */
export function useRelojReal(activo: boolean): number {
  const [ahoraMs, setAhoraMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!activo) {
      return;
    }

    const sincronizar = () => {
      setAhoraMs(Date.now());
    };

    sincronizar();
    const intervalo = window.setInterval(sincronizar, 1000);
    const manejarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        sincronizar();
      }
    };

    document.addEventListener('visibilitychange', manejarVisibilidad);
    window.addEventListener('focus', sincronizar);

    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', manejarVisibilidad);
      window.removeEventListener('focus', sincronizar);
    };
  }, [activo]);

  return ahoraMs;
}
