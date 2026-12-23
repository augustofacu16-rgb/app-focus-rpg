import { describe, expect, it } from 'vitest';
import {
  aplicarExperiencia,
  aplicarVinculo,
  calcularXpRequeridaNivel,
  obtenerProgresoVinculo,
} from './progresion';

describe('progresión de nivel y XP', () => {
  it('calcula la experiencia requerida creciente por nivel', () => {
    expect(calcularXpRequeridaNivel(1)).toBe(100);
    expect(calcularXpRequeridaNivel(2)).toBe(125);
    expect(calcularXpRequeridaNivel(3)).toBe(156);
  });

  it('resuelve múltiples subidas de nivel en una sola acreditación', () => {
    const res = aplicarExperiencia({ nivel: 1, xp: 50 }, 200);
    expect(res).toEqual({
      nivel: 3,
      xp: 25,
      nivelesSubidos: 2,
      xpSiguienteNivel: 156,
    });
  });

  it('ignora experiencia negativa sin retroceder el nivel', () => {
    const res = aplicarExperiencia({ nivel: 2, xp: 40 }, -50);
    expect(res).toEqual({
      nivel: 2,
      xp: 40,
      nivelesSubidos: 0,
      xpSiguienteNivel: 125,
    });
  });
});

describe('progresión de vínculo', () => {
  it('deriva nivel y avance actual a partir de puntos acumulados', () => {
    expect(obtenerProgresoVinculo(120)).toEqual({
      nivelVinculo: 2,
      puntosEnNivelActual: 20,
      puntosPorNivel: 50,
    });
  });

  it('acumula puntos y reporta cuántos niveles de vínculo subió', () => {
    const res = aplicarVinculo({ puntosVinculo: 40, nivelVinculo: 0 }, 75);
    expect(res).toEqual({
      puntosVinculo: 115,
      nivelVinculo: 2,
      puntosEnNivelActual: 15,
      puntosPorNivel: 50,
      nivelesVinculoSubidos: 2,
    });
  });
});
