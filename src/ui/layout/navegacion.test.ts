import { describe, expect, it } from 'vitest';
import { resolverRuta } from './navegacion';

describe('resolverRuta', () => {
  it('devuelve pueblo cuando el hash está vacío o en la raíz', () => {
    expect(resolverRuta('')).toEqual({ vista: 'pueblo', rutaInvalida: null });
    expect(resolverRuta('#')).toEqual({ vista: 'pueblo', rutaInvalida: null });
    expect(resolverRuta('#/')).toEqual({ vista: 'pueblo', rutaInvalida: null });
  });

  it('reconoce vistas válidas con o sin barra inicial y parámetros', () => {
    expect(resolverRuta('#/misiones')).toEqual({
      vista: 'misiones',
      rutaInvalida: null,
    });
    expect(resolverRuta('#biblioteca?tab=1')).toEqual({
      vista: 'biblioteca',
      rutaInvalida: null,
    });
  });

  it('devuelve no-encontrada para rutas inexistentes', () => {
    expect(resolverRuta('#/ruta-inexistente')).toEqual({
      vista: 'no-encontrada',
      rutaInvalida: 'ruta-inexistente',
    });
    expect(resolverRuta('#/404')).toEqual({
      vista: 'no-encontrada',
      rutaInvalida: '404',
    });
  });

  it('ignora el ancla interna del enlace para saltar al contenido', () => {
    expect(resolverRuta('#contenido-principal')).toBeNull();
  });
});
