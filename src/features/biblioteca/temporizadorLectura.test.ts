import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_TEMPORIZADOR_LECTURA,
  MAX_MINUTOS_LECTURA,
  MIN_MINUTOS_LECTURA,
  PASO_MINUTOS_LECTURA,
  ajustarMinutosTemporizadorLectura,
  calcularEstadoTemporizadorLectura,
  calcularPaginasLeidasHasta,
  guardarTemporizadorLectura,
  leerTemporizadorLectura,
  limpiarTemporizadorLectura,
} from './temporizadorLectura';

function crearAlmacenamientoMemoria(): Storage {
  const mapa = new Map<string, string>();
  return {
    get length() {
      return mapa.size;
    },
    clear() {
      mapa.clear();
    },
    getItem(clave: string) {
      return mapa.has(clave) ? (mapa.get(clave) ?? null) : null;
    },
    key(indice: number) {
      return Array.from(mapa.keys())[indice] ?? null;
    },
    removeItem(clave: string) {
      mapa.delete(clave);
    },
    setItem(clave: string, valor: string) {
      mapa.set(clave, String(valor));
    },
  };
}

describe('temporizadorLectura', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calcula lectura libre sin objetivo', () => {
    const inicio = 1_000_000;
    const estado = calcularEstadoTemporizadorLectura(
      { libroId: 3, iniciadaEn: inicio },
      inicio + 18 * 60_000 + 40_000,
    );

    expect(estado.transcurridoMs).toBe(18 * 60_000 + 40_000);
    expect(estado.restanteMs).toBeUndefined();
    expect(estado.porcentaje).toBeUndefined();
    expect(estado.objetivoAlcanzado).toBe(false);
    expect(estado.minutosSugeridos).toBe(19);
  });

  it('calcula lectura con objetivo antes de cumplirlo', () => {
    const inicio = 500_000;
    const estado = calcularEstadoTemporizadorLectura(
      { libroId: 2, iniciadaEn: inicio, duracionObjetivoMs: 25 * 60_000 },
      inicio + 10 * 60_000,
    );

    expect(estado.transcurridoMs).toBe(10 * 60_000);
    expect(estado.restanteMs).toBe(15 * 60_000);
    expect(estado.porcentaje).toBeCloseTo(40);
    expect(estado.objetivoAlcanzado).toBe(false);
    expect(estado.minutosSugeridos).toBe(10);
  });

  it('calcula lectura con objetivo después de cumplirlo', () => {
    const inicio = 500_000;
    const estado = calcularEstadoTemporizadorLectura(
      { libroId: 2, iniciadaEn: inicio, duracionObjetivoMs: 15 * 60_000 },
      inicio + 20 * 60_000,
    );

    expect(estado.transcurridoMs).toBe(20 * 60_000);
    expect(estado.restanteMs).toBe(0);
    expect(estado.porcentaje).toBe(100);
    expect(estado.objetivoAlcanzado).toBe(true);
    expect(estado.minutosSugeridos).toBe(20);
  });

  it('garantiza mínimo 1 minuto sugerido incluso con pocos segundos o reloj atrasado', () => {
    const inicio = 100_000;
    const estadoCorto = calcularEstadoTemporizadorLectura(
      { libroId: 1, iniciadaEn: inicio },
      inicio + 12_000,
    );
    expect(estadoCorto.minutosSugeridos).toBe(1);

    const estadoAtrasado = calcularEstadoTemporizadorLectura(
      { libroId: 1, iniciadaEn: inicio },
      inicio - 5_000,
    );
    expect(estadoAtrasado.transcurridoMs).toBe(0);
    expect(estadoAtrasado.minutosSugeridos).toBe(1);
  });

  it('persiste, lee y limpia la sesión en localStorage', () => {
    const storage = crearAlmacenamientoMemoria();
    vi.stubGlobal('localStorage', storage);

    expect(leerTemporizadorLectura()).toBeNull();

    guardarTemporizadorLectura({
      libroId: 7,
      iniciadaEn: 1_700_000_000_000,
      duracionObjetivoMs: 25 * 60_000,
    });
    expect(storage.getItem(CLAVE_TEMPORIZADOR_LECTURA)).toBeTruthy();
    expect(leerTemporizadorLectura()).toEqual({
      libroId: 7,
      iniciadaEn: 1_700_000_000_000,
      duracionObjetivoMs: 25 * 60_000,
    });

    limpiarTemporizadorLectura();
    expect(leerTemporizadorLectura()).toBeNull();
  });

  it('descarta JSON corrupto o campos inválidos sin lanzar excepciones', () => {
    const storage = crearAlmacenamientoMemoria();
    vi.stubGlobal('localStorage', storage);

    const valoresInvalidos = [
      '{json roto',
      'null',
      '[]',
      JSON.stringify({ libroId: 0, iniciadaEn: 100 }),
      JSON.stringify({ libroId: 1.5, iniciadaEn: 100 }),
      JSON.stringify({ libroId: '1', iniciadaEn: 100 }),
      JSON.stringify({ libroId: 1, iniciadaEn: -1 }),
      JSON.stringify({ libroId: 1, iniciadaEn: 100, duracionObjetivoMs: 0 }),
      JSON.stringify({ libroId: 1, iniciadaEn: 100, duracionObjetivoMs: -500 }),
      JSON.stringify({ libroId: 1, iniciadaEn: 100, duracionObjetivoMs: '25' }),
      JSON.stringify({ libroId: 1, iniciadaEn: 100, duracionObjetivoMs: null }),
    ];

    for (const crudo of valoresInvalidos) {
      storage.setItem(CLAVE_TEMPORIZADOR_LECTURA, crudo);
      expect(leerTemporizadorLectura()).toBeNull();
    }
  });

  it('tolera localStorage inexistente o bloqueado', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(leerTemporizadorLectura()).toBeNull();
    expect(() =>
      guardarTemporizadorLectura({ libroId: 1, iniciadaEn: 100 }),
    ).not.toThrow();
    expect(() => limpiarTemporizadorLectura()).not.toThrow();

    const bloqueado: Storage = {
      length: 0,
      clear() {
        throw new Error('Bloqueado');
      },
      getItem() {
        throw new Error('Bloqueado');
      },
      key() {
        return null;
      },
      removeItem() {
        throw new Error('Bloqueado');
      },
      setItem() {
        throw new Error('Bloqueado');
      },
    };
    vi.stubGlobal('localStorage', bloqueado);
    expect(leerTemporizadorLectura()).toBeNull();
    expect(() =>
      guardarTemporizadorLectura({ libroId: 1, iniciadaEn: 100 }),
    ).not.toThrow();
    expect(() => limpiarTemporizadorLectura()).not.toThrow();
  });

  it('ajusta minutos del temporizador respetando el paso y los límites 5..180', () => {
    expect(MIN_MINUTOS_LECTURA).toBe(5);
    expect(MAX_MINUTOS_LECTURA).toBe(180);
    expect(PASO_MINUTOS_LECTURA).toBe(5);

    expect(ajustarMinutosTemporizadorLectura(25, PASO_MINUTOS_LECTURA)).toBe(
      30,
    );
    expect(ajustarMinutosTemporizadorLectura(25, -PASO_MINUTOS_LECTURA)).toBe(
      20,
    );
    expect(
      ajustarMinutosTemporizadorLectura(
        MIN_MINUTOS_LECTURA,
        -PASO_MINUTOS_LECTURA,
      ),
    ).toBe(MIN_MINUTOS_LECTURA);
    expect(
      ajustarMinutosTemporizadorLectura(
        MAX_MINUTOS_LECTURA,
        PASO_MINUTOS_LECTURA,
      ),
    ).toBe(MAX_MINUTOS_LECTURA);
    expect(ajustarMinutosTemporizadorLectura(2, -10)).toBe(5);
    expect(ajustarMinutosTemporizadorLectura(178, 5)).toBe(180);
    expect(ajustarMinutosTemporizadorLectura(Number.NaN, 5)).toBe(10);
    expect(ajustarMinutosTemporizadorLectura(25, Number.NaN)).toBe(25);
  });

  it('calcula páginas leídas hasta la página final y valida límites', () => {
    expect(calcularPaginasLeidasHasta(40, 68, 320)).toEqual({
      ok: true,
      paginasLeidas: 28,
    });
    expect(calcularPaginasLeidasHasta(40, 40, 320)).toEqual({
      ok: true,
      paginasLeidas: 0,
    });
    expect(calcularPaginasLeidasHasta(40, 320, 320)).toEqual({
      ok: true,
      paginasLeidas: 280,
    });
    // Libro heredado sin paginasTotales definidas
    expect(calcularPaginasLeidasHasta(15, 45)).toEqual({
      ok: true,
      paginasLeidas: 30,
    });

    const menor = calcularPaginasLeidasHasta(40, 39, 320);
    expect(menor.ok).toBe(false);
    expect(menor.paginasLeidas).toBe(0);
    expect(menor.error).toContain('40');

    const mayor = calcularPaginasLeidasHasta(40, 321, 320);
    expect(mayor.ok).toBe(false);
    expect(mayor.paginasLeidas).toBe(0);
    expect(mayor.error).toContain('320');

    const noEntero = calcularPaginasLeidasHasta(10, 12.5, 100);
    expect(noEntero.ok).toBe(false);
    expect(noEntero.error).toBeTruthy();

    const noFinito = calcularPaginasLeidasHasta(10, Number.NaN, 100);
    expect(noFinito.ok).toBe(false);
    expect(noFinito.error).toBeTruthy();
  });
});
