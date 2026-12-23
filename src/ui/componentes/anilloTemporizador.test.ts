import { describe, expect, it } from 'vitest';
import { calcularGeometriaAnillo } from './anilloTemporizador';

describe('calcularGeometriaAnillo', () => {
  it('calcula radio, circunferencia y desplazamiento al 50%', () => {
    const geom = calcularGeometriaAnillo(500, 1000, 220, 14);
    const radioEsperado = 103;
    const circunferenciaEsperada = 2 * Math.PI * radioEsperado;

    expect(geom.radio).toBe(radioEsperado);
    expect(geom.circunferencia).toBeCloseTo(circunferenciaEsperada, 6);
    expect(geom.progresoNormalizado).toBe(0.5);
    expect(geom.desplazamientoTrazo).toBeCloseTo(circunferenciaEsperada * 0.5, 6);
  });

  it('acota el progreso entre 0 y 1 y evita NaN con máximo 0', () => {
    expect(calcularGeometriaAnillo(-20, 100, 200, 10).progresoNormalizado).toBe(0);
    expect(calcularGeometriaAnillo(250, 100, 200, 10).progresoNormalizado).toBe(1);

    const sinMaximo = calcularGeometriaAnillo(30, 0, 200, 10);
    expect(sinMaximo.progresoNormalizado).toBe(0);
    expect(sinMaximo.desplazamientoTrazo).toBeCloseTo(sinMaximo.circunferencia, 6);
  });

  it('evita radios negativos cuando el grosor supera el tamaño', () => {
    const geom = calcularGeometriaAnillo(50, 100, 10, 20);
    expect(geom.radio).toBe(0);
    expect(geom.circunferencia).toBe(0);
    expect(geom.desplazamientoTrazo).toBe(0);
  });
});
