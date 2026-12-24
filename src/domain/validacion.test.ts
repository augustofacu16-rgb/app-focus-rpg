import { describe, expect, it } from 'vitest';
import {
  LIMITES_TEXTO,
  validarNombreJugador,
  validarNumeroCampo,
  validarTextoCampo,
} from './validacion';

describe('LIMITES_TEXTO', () => {
  it('define los topes esperados para todos los campos de texto', () => {
    expect(LIMITES_TEXTO).toEqual({
      nombreJugador: 40,
      tituloMision: 120,
      actividadExpedicion: 120,
      tituloLibro: 120,
      autorLibro: 80,
      capitulo: 80,
      notaFinal: 500,
      reflexionSesion: 600,
      urlPortada: 2000,
    });
  });
});

describe('validarTextoCampo', () => {
  it('recorta espacios y acepta textos válidos dentro del límite', () => {
    const res = validarTextoCampo('  Leer capítulo 1\nCon notas\tclave  ', {
      max: 120,
      etiqueta: 'título',
      requerido: true,
    });
    expect(res).toEqual({
      ok: true,
      valorLimpio: 'Leer capítulo 1\nCon notas\tclave',
    });
  });

  it('rechaza textos vacíos cuando es requerido', () => {
    const res = validarTextoCampo('   ', {
      max: 120,
      etiqueta: 'título de la misión',
      requerido: true,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/obligatorio/i);
  });

  it('permite texto vacío cuando no es requerido', () => {
    const res = validarTextoCampo('   ', {
      max: 80,
      etiqueta: 'autor',
      requerido: false,
    });
    expect(res).toEqual({ ok: true, valorLimpio: '' });
  });

  it('rechaza textos que superan la longitud máxima', () => {
    const largo = 'a'.repeat(121);
    const res = validarTextoCampo(largo, {
      max: 120,
      etiqueta: 'título de la misión',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/120 caracteres/i);
  });

  it('rechaza caracteres de control pero permite \\n y \\t', () => {
    const conNul = validarTextoCampo('Hola\x00mundo', {
      max: 120,
      etiqueta: 'nota',
    });
    expect(conNul.ok).toBe(false);
    expect(conNul.error).toMatch(/caracteres de control/i);

    const conEscape = validarTextoCampo('Hola\x1Bmundo', {
      max: 120,
      etiqueta: 'nota',
    });
    expect(conEscape.ok).toBe(false);

    const conSaltoYTab = validarTextoCampo('Línea 1\n\tLínea 2', {
      max: 120,
      etiqueta: 'nota',
    });
    expect(conSaltoYTab.ok).toBe(true);
  });
});

describe('validarNumeroCampo', () => {
  it('acepta enteros válidos dentro de rango', () => {
    expect(
      validarNumeroCampo(' 25 ', { min: 1, max: 720, etiqueta: 'duración' }),
    ).toEqual({ ok: true, numero: 25 });
    expect(
      validarNumeroCampo(0, { min: 0, etiqueta: 'páginas leídas' }),
    ).toEqual({ ok: true, numero: 0 });
  });

  it('rechaza números negativos explícitamente', () => {
    const resStr = validarNumeroCampo('-5', {
      min: 0,
      etiqueta: 'páginas leídas',
    });
    expect(resStr.ok).toBe(false);
    expect(resStr.error).toBe(
      'No se permiten números negativos en páginas leídas.',
    );

    const resNum = validarNumeroCampo(-1, {
      min: 1,
      etiqueta: 'duración',
    });
    expect(resNum.ok).toBe(false);
    expect(resNum.error).toBe(
      'No se permiten números negativos en duración.',
    );
  });

  it('rechaza NaN, Infinity y texto no numérico', () => {
    for (const malo of [NaN, Infinity, -Infinity, 'abc', '12px', '']) {
      const res = validarNumeroCampo(malo, {
        min: 0,
        etiqueta: 'minutos',
      });
      expect(res.ok).toBe(false);
      expect(res.error).toMatch(/número válido/i);
    }
  });

  it('rechaza decimales por defecto y los permite si entero es false', () => {
    const resEntero = validarNumeroCampo('12.5', {
      min: 1,
      etiqueta: 'minutos',
    });
    expect(resEntero.ok).toBe(false);
    expect(resEntero.error).toBe(
      'Ingresá un número entero válido en minutos.',
    );

    const resDecimal = validarNumeroCampo('12.5', {
      min: 1,
      entero: false,
      etiqueta: 'minutos',
    });
    expect(resDecimal).toEqual({ ok: true, numero: 12.5 });
  });

  it('valida min, max y permitirVacioComoCero', () => {
    const bajoMin = validarNumeroCampo(0, { min: 1, etiqueta: 'duración' });
    expect(bajoMin.ok).toBe(false);
    expect(bajoMin.error).toMatch(/al menos 1/i);

    const sobreMax = validarNumeroCampo(721, {
      min: 1,
      max: 720,
      etiqueta: 'duración',
    });
    expect(sobreMax.ok).toBe(false);
    expect(sobreMax.error).toMatch(/720/);

    const vacioCero = validarNumeroCampo('   ', {
      min: 0,
      etiqueta: 'páginas leídas',
      permitirVacioComoCero: true,
    });
    expect(vacioCero).toEqual({ ok: true, numero: 0 });

    const vacioCeroMin1 = validarNumeroCampo('', {
      min: 1,
      etiqueta: 'minutos',
      permitirVacioComoCero: true,
    });
    expect(vacioCeroMin1.ok).toBe(false);
    expect(vacioCeroMin1.error).toMatch(/al menos 1/i);
  });
});

describe('validarNombreJugador', () => {
  it('recorta espacios y acepta nombres válidos hasta 40 caracteres', () => {
    expect(validarNombreJugador('  Lucía Vega  ')).toEqual({
      ok: true,
      valorLimpio: 'Lucía Vega',
    });

    const limiteExacto = 'a'.repeat(40);
    expect(validarNombreJugador(limiteExacto)).toEqual({
      ok: true,
      valorLimpio: limiteExacto,
    });
  });

  it('rechaza valores vacíos, solo espacios o que no son string', () => {
    for (const vacio of ['', '   ', null as unknown as string, 123 as unknown as string]) {
      const res = validarNombreJugador(vacio);
      expect(res).toEqual({
        ok: false,
        valorLimpio: '',
        error: 'Ingresá tu nombre para continuar.',
      });
    }
  });

  it('rechaza nombres que superan los 40 caracteres tras recortar espacios', () => {
    const demasiadoLargo = 'a'.repeat(41);
    const res = validarNombreJugador(`  ${demasiadoLargo}  `);
    expect(res).toEqual({
      ok: false,
      valorLimpio: demasiadoLargo,
      error: 'El nombre del protagonista no puede superar los 40 caracteres (tiene 41).',
    });
  });

  it('rechaza cualquier carácter de control ASCII incluyendo \\n, \\r, \\t y \\x00', () => {
    for (const conControl of [
      'Ana\nBelén',
      'Ana\rBelén',
      'Ana\tBelén',
      'Ana\x00',
      'Ana\x7F',
    ]) {
      const res = validarNombreJugador(conControl);
      expect(res.ok).toBe(false);
      expect(res.error).toBe(
        'El nombre del protagonista contiene caracteres de control no permitidos.',
      );
    }
  });
});
