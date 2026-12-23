import { describe, expect, it } from 'vitest';
import balance from '../content/balance.json';
import {
  calcularRecompensaExpedicion,
  calcularRecompensaMision,
} from './recompensas';

describe('recompensas de misiones', () => {
  it('calcula recompensas normales usando el archivo de balance', () => {
    expect(calcularRecompensaMision('baja', 'normal')).toEqual({
      xp: 10,
      monedas: 5,
      puntosVinculoGuia: 2,
    });
    expect(calcularRecompensaMision('media', 'normal')).toEqual({
      xp: 20,
      monedas: 10,
      puntosVinculoGuia: 4,
    });
  });

  it('aplica el multiplicador de prioridad del día', () => {
    expect(calcularRecompensaMision('alta', 'del_dia')).toEqual({
      xp: Math.round(
        balance.xpPorDificultad.alta * balance.multiplicadorPrioridadDelDia,
      ),
      monedas: Math.round(
        balance.monedasPorDificultad.alta *
          balance.multiplicadorPrioridadDelDia,
      ),
      puntosVinculoGuia: Math.max(
        1,
        Math.round(
          Math.round(
            balance.xpPorDificultad.alta * balance.multiplicadorPrioridadDelDia,
          ) / 5,
        ),
      ),
    });
  });
});

describe('recompensas de expediciones', () => {
  it('no otorga recompensas si no se alcanza la duración mínima', () => {
    expect(
      calcularRecompensaExpedicion({
        duracionPlanificadaMs: 25 * 60_000,
        duracionRealMs: 45_000,
        interrumpida: true,
      }),
    ).toEqual({
      xpGanada: 0,
      monedasGanadas: 0,
      materialesGanados: 0,
      puntosVinculo: 0,
      minutosAcreditados: 0,
      aplicoTopeDiario: false,
    });
  });

  it('otorga recompensa plena en expediciones completadas dentro del tope diario', () => {
    const res = calcularRecompensaExpedicion({
      duracionPlanificadaMs: 30 * 60_000,
      duracionRealMs: 32 * 60_000,
      interrumpida: false,
      minutosPreviosHoy: 0,
      bonificacionRachaPorcentaje: 0,
    });

    expect(res).toEqual({
      xpGanada: 60,
      monedasGanadas: 30,
      materialesGanados: 2,
      puntosVinculo: 6,
      minutosAcreditados: 30,
      aplicoTopeDiario: false,
    });
  });

  it('acota la duración efectiva al tiempo real cuando la expedición se interrumpe', () => {
    const res = calcularRecompensaExpedicion({
      duracionPlanificadaMs: 60 * 60_000,
      duracionRealMs: 20 * 60_000,
      interrumpida: true,
    });

    expect(res.minutosAcreditados).toBe(20);
    expect(res.xpGanada).toBe(40);
    expect(res.monedasGanadas).toBe(20);
    expect(res.materialesGanados).toBe(0);
    expect(res.puntosVinculo).toBe(4);
    expect(res.aplicoTopeDiario).toBe(false);
  });

  it('aplica rendimiento decreciente al superar el tope diario y acota la bonificación de racha', () => {
    const res = calcularRecompensaExpedicion({
      duracionPlanificadaMs: 60 * 60_000,
      duracionRealMs: 60 * 60_000,
      interrumpida: false,
      minutosPreviosHoy: 210,
      bonificacionRachaPorcentaje: 50,
    });

    // 30 min plenos + 30 min al 50% = 45 min ponderados, bono acotado a 10%
    expect(res.aplicoTopeDiario).toBe(true);
    expect(res.minutosAcreditados).toBe(60);
    expect(res.xpGanada).toBe(Math.round(45 * 2 * 1.1));
    expect(res.monedasGanadas).toBe(Math.round(45 * 1 * 1.1));
    expect(res.materialesGanados).toBe(2);
    expect(res.puntosVinculo).toBe(Math.round(45 / 5));
  });
});
