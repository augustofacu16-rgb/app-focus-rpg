import { describe, expect, it } from 'vitest';
import { calcularRachaFlexible } from './rachas';

describe('racha flexible sin castigo al descanso', () => {
  it('devuelve ceros cuando no hay fechas activas válidas', () => {
    expect(calcularRachaFlexible([], '2026-12-23')).toEqual({
      rachaActual: 0,
      mejorRacha: 0,
      diasActivosTotales: 0,
      enDescansoHoy: true,
      bonificacionPorcentaje: 0,
    });
  });

  it('deduplica fechas, ignora futuras e inválidas y mantiene racha con 2 días de descanso', () => {
    const res = calcularRachaFlexible(
      [
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        // Descanso 06 y 07 (2 días permitidos en ventana de 7)
        '2026-12-08',
        '2026-12-08',
        '2026-12-09',
        '2026-12-10',
        '2026-12-99',
        '2026-12-15',
      ],
      '2026-12-10',
    );

    expect(res).toEqual({
      rachaActual: 8,
      mejorRacha: 8,
      diasActivosTotales: 8,
      enDescansoHoy: false,
      bonificacionPorcentaje: 8,
    });
  });

  it('mantiene la racha si hoy es día de descanso dentro de la tolerancia semanal', () => {
    const res = calcularRachaFlexible(
      ['2026-12-01', '2026-12-02', '2026-12-03'],
      '2026-12-05',
    );

    expect(res.rachaActual).toBe(3);
    expect(res.enDescansoHoy).toBe(true);
    expect(res.bonificacionPorcentaje).toBe(3);
  });

  it('corta la racha actual al superar los descansos permitidos pero conserva mejorRacha', () => {
    const res = calcularRachaFlexible(
      [
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-08',
      ],
      '2026-12-10',
    );

    // En la ventana [04..10] hay 4 días sin actividad (06, 07, 09, 10) > 2
    expect(res.rachaActual).toBe(1);
    expect(res.mejorRacha).toBe(6);
    expect(res.enDescansoHoy).toBe(true);
  });

  it('acota la bonificación porcentual al máximo configurado en balance', () => {
    const fechas = Array.from({ length: 14 }, (_, indice) => {
      const dia = String(indice + 1).padStart(2, '0');
      return `2026-12-${dia}`;
    });
    const res = calcularRachaFlexible(fechas, '2026-12-14');

    expect(res.rachaActual).toBe(14);
    expect(res.bonificacionPorcentaje).toBe(10);
  });
});
