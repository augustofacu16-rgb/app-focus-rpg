import { describe, expect, it } from 'vitest';
import {
  VISTAS,
  esVistaInmersiva,
  extraerParametroHash,
  resolverRuta,
} from './navegacion';

describe('esVistaInmersiva', () => {
  it('devuelve true para las vistas inmersivas pueblo y biblioteca', () => {
    expect(esVistaInmersiva('pueblo')).toBe(true);
    expect(esVistaInmersiva('biblioteca')).toBe(true);
  });

  it('devuelve false para el resto de las vistas principales y no-encontrada', () => {
    expect(esVistaInmersiva('misiones')).toBe(false);
    expect(esVistaInmersiva('expedicion')).toBe(false);
    expect(esVistaInmersiva('aventureros')).toBe(false);
    expect(esVistaInmersiva('historial')).toBe(false);
    expect(esVistaInmersiva('campana')).toBe(false);
    expect(esVistaInmersiva('no-encontrada')).toBe(false);
  });
});

describe('VISTAS', () => {
  it('mantiene exactamente las 6 pestañas principales sin agregar campaña a la barra', () => {
    expect(VISTAS).toHaveLength(6);
    expect(VISTAS.some((vista) => vista.id === 'campana')).toBe(false);
  });
});

describe('extraerParametroHash', () => {
  it('devuelve el valor recortado cuando el parámetro está presente', () => {
    expect(
      extraerParametroHash('#/expedicion?personajeId=%20guia%20', 'personajeId'),
    ).toBe('guia');
    expect(
      extraerParametroHash(
        '#/expedicion?misionId=4&personajeId=bibliotecaria',
        'personajeId',
      ),
    ).toBe('bibliotecaria');
  });

  it('devuelve null cuando no hay consulta, falta la clave o está vacía', () => {
    expect(extraerParametroHash('#/expedicion', 'personajeId')).toBeNull();
    expect(
      extraerParametroHash('#/expedicion?misionId=4', 'personajeId'),
    ).toBeNull();
    expect(
      extraerParametroHash('#/expedicion?personajeId=', 'personajeId'),
    ).toBeNull();
    expect(
      extraerParametroHash('#/expedicion?personajeId=%20%20', 'personajeId'),
    ).toBeNull();
  });
});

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
    expect(resolverRuta('#/campana')).toEqual({
      vista: 'campana',
      rutaInvalida: null,
    });
    expect(resolverRuta('#campana?nivel=nivel-1')).toEqual({
      vista: 'campana',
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
