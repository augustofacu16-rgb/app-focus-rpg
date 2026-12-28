import { describe, expect, it } from 'vitest';
import {
  calcularEstadoBiblioteca,
  calcularXpBiblioteca,
} from './biblioteca';

describe('restauración y XP de la biblioteca', () => {
  it('calcula la XP de biblioteca combinando minutos, páginas y libros completados', () => {
    expect(calcularXpBiblioteca(0, 0, 0)).toBe(0);
    // 60 * 2 + 40 * 1 + 1 * 150 = 120 + 40 + 150 = 310
    expect(calcularXpBiblioteca(60, 40, 1)).toBe(310);
    // Protege contra valores negativos o no finitos
    expect(calcularXpBiblioteca(-10, Number.NaN, -2)).toBe(0);
  });

  it('inicia en estado dañada y calcula avance proporcional por XP de biblioteca', () => {
    // 75 min * 2 = 150 XP -> 50% del umbral parcial (300 XP)
    const res = calcularEstadoBiblioteca(75, 0);
    expect(res).toEqual({
      estadoVisual: 'danada',
      minutosEfectivos: 75,
      siguienteEstado: 'parcial',
      minutosObjetivoSiguiente: 300,
      librosObjetivoSiguiente: 1,
      porcentajeProgreso: 50,
      xpBiblioteca: 150,
      xpBaseEtapa: 0,
      xpObjetivoSiguiente: 300,
    });
  });

  it('contabiliza las páginas leídas al calcular XP y porcentaje de progreso', () => {
    // 50 min * 2 + 50 páginas * 1 = 150 XP -> 50% de 300 XP
    const danada = calcularEstadoBiblioteca(50, 0, undefined, 50);
    expect(danada.estadoVisual).toBe('danada');
    expect(danada.xpBiblioteca).toBe(150);
    expect(danada.porcentajeProgreso).toBe(50);

    // 100 min * 2 + 100 páginas * 1 = 300 XP -> parcial exacto (0% hacia 1200)
    const parcial = calcularEstadoBiblioteca(100, 0, undefined, 100);
    expect(parcial.estadoVisual).toBe('parcial');
    expect(parcial.xpBiblioteca).toBe(300);
    expect(parcial.xpBaseEtapa).toBe(300);
    expect(parcial.xpObjetivoSiguiente).toBe(1200);
    expect(parcial.porcentajeProgreso).toBe(0);
  });

  it('pasa a parcial y luego a recuperada al alcanzar los umbrales de XP', () => {
    // 100 min * 2 + 1 libro * 150 = 350 XP -> parcial
    const parcial = calcularEstadoBiblioteca(100, 1);
    expect(parcial.estadoVisual).toBe('parcial');
    expect(parcial.minutosEfectivos).toBe(160);
    expect(parcial.siguienteEstado).toBe('recuperada');
    expect(parcial.xpBiblioteca).toBe(350);

    // 375 min * 2 + 150 págs * 1 + 2 libros * 150 = 750 + 150 + 300 = 1200 XP
    const recuperada = calcularEstadoBiblioteca(375, 2, undefined, 150);
    expect(recuperada).toEqual({
      estadoVisual: 'recuperada',
      minutosEfectivos: 495,
      siguienteEstado: null,
      minutosObjetivoSiguiente: null,
      librosObjetivoSiguiente: null,
      porcentajeProgreso: 100,
      xpBiblioteca: 1200,
      xpBaseEtapa: 1200,
      xpObjetivoSiguiente: null,
    });
  });

  it('un libro completado sin minutos aporta 150 XP y no alcanza parcial por sí solo', () => {
    const res = calcularEstadoBiblioteca(0, 1);
    expect(res.estadoVisual).toBe('danada');
    expect(res.xpBiblioteca).toBe(150);
    expect(res.porcentajeProgreso).toBe(50);
    expect(res.minutosEfectivos).toBe(60);
  });
});
