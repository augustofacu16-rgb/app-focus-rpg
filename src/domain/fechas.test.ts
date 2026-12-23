import { describe, expect, it } from 'vitest';
import {
  diferenciaDiasCalendario,
  esFechaDDMMAAAAValida,
  esFechaISOValida,
  formatearFechaDDMMAAAA,
  formatearFechaHoraDDMMAAAA,
  formatearTimestampDDMMAAAA,
  obtenerFechaLocalISO,
  parsearFechaDDMMAAAAaISO,
  sumarDiasFechaISO,
} from './fechas';

describe('fechas locales', () => {
  it('formatea una fecha usando los componentes locales sin deriva UTC', () => {
    const fecha = new Date(2026, 0, 5, 23, 59, 59);
    expect(obtenerFechaLocalISO(fecha)).toBe('2026-01-05');
  });

  it('valida fechas ISO reales y rechaza fechas inexistentes o con mal formato', () => {
    expect(esFechaISOValida('2024-02-29')).toBe(true);
    expect(esFechaISOValida('2026-12-23')).toBe(true);
    expect(esFechaISOValida('2026-02-29')).toBe(false);
    expect(esFechaISOValida('2026-13-01')).toBe(false);
    expect(esFechaISOValida('23-12-2026')).toBe(false);
    expect(esFechaISOValida('2026-1-5')).toBe(false);
  });

  it('suma y resta días cruzando límites de mes y año bisiesto', () => {
    expect(sumarDiasFechaISO('2024-02-28', 1)).toBe('2024-02-29');
    expect(sumarDiasFechaISO('2024-02-29', 1)).toBe('2024-03-01');
    expect(sumarDiasFechaISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDiasFechaISO('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('calcula diferencias exactas de días calendario', () => {
    expect(diferenciaDiasCalendario('2026-12-01', '2026-12-01')).toBe(0);
    expect(diferenciaDiasCalendario('2026-12-01', '2026-12-10')).toBe(9);
    expect(diferenciaDiasCalendario('2026-12-10', '2026-12-01')).toBe(-9);
    expect(diferenciaDiasCalendario('2024-02-28', '2024-03-01')).toBe(2);
  });

  it('lanza error en español si recibe fechas inválidas', () => {
    expect(() => sumarDiasFechaISO('2026-02-30', 1)).toThrow(/Fecha inválida/i);
    expect(() => diferenciaDiasCalendario('invalida', '2026-12-01')).toThrow(
      /Fecha de inicio inválida/i,
    );
    expect(() => diferenciaDiasCalendario('2026-12-01', '2026-99-01')).toThrow(
      /Fecha de fin inválida/i,
    );
  });

  it('formatea fechas ISO y timestamps a DD/MM/AAAA y DD/MM/AAAA HH:mm', () => {
    expect(formatearFechaDDMMAAAA('2026-12-23')).toBe('23/12/2026');
    expect(formatearFechaDDMMAAAA('2026-02-29')).toBe('');
    expect(formatearFechaDDMMAAAA('invalida')).toBe('');

    const ts = new Date(2026, 0, 5, 9, 7, 0).getTime();
    expect(formatearTimestampDDMMAAAA(ts)).toBe('05/01/2026');
    expect(formatearFechaHoraDDMMAAAA(ts)).toBe('05/01/2026 09:07');
    expect(formatearTimestampDDMMAAAA(Number.NaN)).toBe('');
    expect(formatearFechaHoraDDMMAAAA(Number.POSITIVE_INFINITY)).toBe('');
  });

  it('parsea y valida estrictamente fechas DD/MM/AAAA incluyendo bisiestos', () => {
    expect(parsearFechaDDMMAAAAaISO('23/12/2026')).toBe('2026-12-23');
    expect(parsearFechaDDMMAAAAaISO('29/02/2024')).toBe('2024-02-29');
    expect(parsearFechaDDMMAAAAaISO(' 05/01/2026 ')).toBe('2026-01-05');

    expect(parsearFechaDDMMAAAAaISO('29/02/2026')).toBeNull();
    expect(parsearFechaDDMMAAAAaISO('31/04/2026')).toBeNull();
    expect(parsearFechaDDMMAAAAaISO('2026-12-23')).toBeNull();
    expect(parsearFechaDDMMAAAAaISO('5/1/2026')).toBeNull();
    expect(parsearFechaDDMMAAAAaISO('00/12/2026')).toBeNull();

    expect(esFechaDDMMAAAAValida('29/02/2024')).toBe(true);
    expect(esFechaDDMMAAAAValida('29/02/2026')).toBe(false);
  });
});
