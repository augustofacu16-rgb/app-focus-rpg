import balance from '../content/balance.json';
import type { Dificultad, Prioridad } from './tipos';

/** Recompensa otorgada al completar una misión diaria sin temporizador. */
export interface RecompensaMision {
  xp: number;
  monedas: number;
  puntosVinculoGuia: number;
}

/** Calcula la experiencia, las monedas y el vínculo con la Guía para una misión. */
export function calcularRecompensaMision(
  dificultad: Dificultad,
  prioridad: Prioridad,
  config = balance,
): RecompensaMision {
  const multiplicador =
    prioridad === 'del_dia' ? config.multiplicadorPrioridadDelDia : 1;
  const xp = Math.round(config.xpPorDificultad[dificultad] * multiplicador);
  const monedas = Math.round(
    config.monedasPorDificultad[dificultad] * multiplicador,
  );
  const puntosVinculoGuia = Math.max(1, Math.round(xp / 5));

  return { xp, monedas, puntosVinculoGuia };
}

/** Parámetros necesarios para calcular la recompensa de una expedición. */
export interface ParametrosRecompensaExpedicion {
  duracionPlanificadaMs: number;
  duracionRealMs: number;
  interrumpida: boolean;
  minutosPreviosHoy?: number;
  bonificacionRachaPorcentaje?: number;
}

/** Desglose de recompensas acreditables al cerrar una expedición. */
export interface RecompensaExpedicion {
  xpGanada: number;
  monedasGanadas: number;
  materialesGanados: number;
  puntosVinculo: number;
  minutosAcreditados: number;
  aplicoTopeDiario: boolean;
}

/**
 * Calcula las recompensas de una expedición aplicando duración mínima,
 * tope diario con rendimiento decreciente y bonificación por racha flexible.
 */
export function calcularRecompensaExpedicion(
  params: ParametrosRecompensaExpedicion,
  config = balance,
): RecompensaExpedicion {
  const duracionPlanificadaSegura = Math.max(0, params.duracionPlanificadaMs);
  const duracionEfectivaMs = params.interrumpida
    ? Math.min(Math.max(0, params.duracionRealMs), duracionPlanificadaSegura)
    : duracionPlanificadaSegura;

  const minutosEfectivos = duracionEfectivaMs / 60_000;
  if (minutosEfectivos < config.expedicion.minutosMinimosParaRecompensa) {
    return {
      xpGanada: 0,
      monedasGanadas: 0,
      materialesGanados: 0,
      puntosVinculo: 0,
      minutosAcreditados: 0,
      aplicoTopeDiario: false,
    };
  }

  const cupoPleno = Math.max(
    0,
    config.expedicion.topeMinutosDiariosRecompensaPlena -
      Math.max(0, params.minutosPreviosHoy ?? 0),
  );
  const minutosPlenos = Math.min(minutosEfectivos, cupoPleno);
  const minutosConDescuento = Math.max(0, minutosEfectivos - minutosPlenos);
  const minutosPonderados =
    minutosPlenos +
    minutosConDescuento * config.expedicion.factorRendimientoDecreciente;

  const bonoRacha = Math.min(
    Math.max(0, params.bonificacionRachaPorcentaje ?? 0),
    config.racha.bonificacionMaximaPorcentaje,
  );
  const multiplicadorRacha = 1 + bonoRacha / 100;

  const xpGanada = Math.max(
    1,
    Math.round(
      minutosPonderados * config.expedicion.xpPorMinuto * multiplicadorRacha,
    ),
  );
  const monedasGanadas = Math.max(
    1,
    Math.round(
      minutosPonderados *
        config.expedicion.monedasPorMinuto *
        multiplicadorRacha,
    ),
  );
  const materialesGanados = !params.interrumpida
    ? Math.max(1, Math.floor(minutosPlenos / 15))
    : Math.floor(minutosPlenos / 25);
  const puntosVinculo = Math.max(1, Math.round(minutosPonderados / 5));
  const minutosAcreditados = Math.floor(minutosEfectivos);
  const aplicoTopeDiario = minutosConDescuento > 0;

  return {
    xpGanada,
    monedasGanadas,
    materialesGanados,
    puntosVinculo,
    minutosAcreditados,
    aplicoTopeDiario,
  };
}
