import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_TEMPORIZADOR_LECTURA,
  calcularEstadoTemporizadorLectura,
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
});
