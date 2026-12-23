import { describe, expect, it } from 'vitest';
import { calcularEstadoBiblioteca } from './biblioteca';

describe('restauración de la biblioteca', () => {
  it('inicia en estado dañada y calcula avance proporcional por minutos', () => {
    const res = calcularEstadoBiblioteca(150, 0);
    expect(res).toEqual({
      estadoVisual: 'danada',
      minutosEfectivos: 150,
      siguienteEstado: 'parcial',
      minutosObjetivoSiguiente: 300,
      librosObjetivoSiguiente: 1,
      porcentajeProgreso: 50,
    });
  });

  it('pasa a parcial al completar 1 libro aunque no alcance los minutos', () => {
    const res = calcularEstadoBiblioteca(0, 1);
    expect(res.estadoVisual).toBe('parcial');
    expect(res.minutosEfectivos).toBe(60);
    expect(res.siguienteEstado).toBe('recuperada');
    expect(res.porcentajeProgreso).toBe(0);
  });

  it('considera el avance por minutos equivalentes de libros completados', () => {
    const res = calcularEstadoBiblioteca(240, 1);
    expect(res.estadoVisual).toBe('parcial');
    expect(res.minutosEfectivos).toBe(300);

    const recuperada = calcularEstadoBiblioteca(1020, 3);
    expect(recuperada.estadoVisual).toBe('recuperada');
    expect(recuperada.siguienteEstado).toBeNull();
    expect(recuperada.porcentajeProgreso).toBe(100);
  });

  it('recupera la biblioteca por minutos efectivos aunque haya menos de 3 libros', () => {
    const res = calcularEstadoBiblioteca(1080, 2);
    expect(res).toEqual({
      estadoVisual: 'recuperada',
      minutosEfectivos: 1200,
      siguienteEstado: null,
      minutosObjetivoSiguiente: null,
      librosObjetivoSiguiente: null,
      porcentajeProgreso: 100,
    });
  });
});
