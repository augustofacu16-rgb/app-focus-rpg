import balance from '../content/balance.json';
import type { Personaje } from './tipos';

/** Calcula la experiencia total necesaria para subir desde el nivel indicado al siguiente. */
export function calcularXpRequeridaNivel(
  nivel: number,
  config = balance.progresion,
): number {
  return Math.round(
    config.xpBaseNivel *
      Math.pow(config.factorCrecimientoNivel, Math.max(0, nivel - 1)),
  );
}

/** Estado resultante tras acreditar experiencia a un personaje. */
export interface ResultadoExperiencia {
  nivel: number;
  xp: number;
  nivelesSubidos: number;
  xpSiguienteNivel: number;
}

/** Aplica experiencia ganada y resuelve todas las subidas de nivel correspondientes. */
export function aplicarExperiencia(
  actual: Pick<Personaje, 'nivel' | 'xp'>,
  xpGanada: number,
  config = balance.progresion,
): ResultadoExperiencia {
  let nivel = Math.max(1, Math.floor(actual.nivel));
  let xp = Math.max(0, actual.xp) + Math.max(0, Math.round(xpGanada));
  let nivelesSubidos = 0;

  while (xp >= calcularXpRequeridaNivel(nivel, config)) {
    xp -= calcularXpRequeridaNivel(nivel, config);
    nivel += 1;
    nivelesSubidos += 1;
  }

  return {
    nivel,
    xp,
    nivelesSubidos,
    xpSiguienteNivel: calcularXpRequeridaNivel(nivel, config),
  };
}

/** Desglose visual del nivel y progreso de vínculo afectivo. */
export interface ProgresoVinculo {
  nivelVinculo: number;
  puntosEnNivelActual: number;
  puntosPorNivel: number;
}

/** Deriva el nivel de vínculo y el avance dentro del nivel actual desde puntos acumulados. */
export function obtenerProgresoVinculo(
  puntosVinculo: number,
  config = balance.progresion,
): ProgresoVinculo {
  const puntosSeguros = Math.max(0, Math.floor(puntosVinculo));
  const nivelVinculo = Math.floor(puntosSeguros / config.puntosPorNivelVinculo);
  const puntosEnNivelActual = puntosSeguros % config.puntosPorNivelVinculo;

  return {
    nivelVinculo,
    puntosEnNivelActual,
    puntosPorNivel: config.puntosPorNivelVinculo,
  };
}

/** Estado resultante tras sumar puntos de vínculo a un personaje. */
export interface ResultadoVinculo extends ProgresoVinculo {
  puntosVinculo: number;
  nivelesVinculoSubidos: number;
}

/** Acumula puntos de vínculo y calcula cuántos niveles de vínculo subió el personaje. */
export function aplicarVinculo(
  actual: Pick<Personaje, 'puntosVinculo' | 'nivelVinculo'>,
  puntosGanados: number,
  config = balance.progresion,
): ResultadoVinculo {
  const puntosVinculo =
    Math.max(0, Math.floor(actual.puntosVinculo)) +
    Math.max(0, Math.round(puntosGanados));
  const progreso = obtenerProgresoVinculo(puntosVinculo, config);
  const nivelesVinculoSubidos = Math.max(
    0,
    progreso.nivelVinculo - actual.nivelVinculo,
  );

  return {
    ...progreso,
    puntosVinculo,
    nivelesVinculoSubidos,
  };
}
