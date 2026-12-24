import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  desmarcarCierreEnCurso,
  guardarResumenCierrePendiente,
  intentarMarcarCierreEnCurso,
  intentarMarcarNotificada,
  limpiarResumenCierrePendiente,
  obtenerResumenCierrePendiente,
  reiniciarEstadoCierrePruebas,
  type ResumenCierreExpedicion,
} from './estadoCierreExpedicion';
import {
  calcularTiemposExpedicion,
  extraerMisionIdDesdeHash,
  extraerPersonajeIdDesdeHash,
} from './relojExpedicion';

function crearResumenEjemplo(expedicionId = 10): ResumenCierreExpedicion {
  return {
    expedicionId,
    actividad: 'Estudiar álgebra',
    misionId: 3,
    personajesIds: ['aventurera'],
    resultado: {
      estado: 'completada',
      duracionRealMs: 1_500_000,
      xpGanada: 30,
      monedasGanadas: 15,
      materialesGanados: 2,
      puntosVinculoGanados: 10,
      aplicoTopeDiario: false,
      yaFinalizada: false,
      subidasNivel: [],
      subidasVinculo: [],
    },
  };
}

function crearStorageMemoria(inicial: Record<string, string> = {}) {
  const mapa = new Map<string, string>(Object.entries(inicial));
  return {
    getItem(clave: string): string | null {
      return mapa.get(clave) ?? null;
    },
    setItem(clave: string, valor: string): void {
      mapa.set(clave, valor);
    },
    removeItem(clave: string): void {
      mapa.delete(clave);
    },
  };
}

describe('extraerPersonajeIdDesdeHash', () => {
  it('acepta identificadores seguros y recorta espacios alrededor', () => {
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=aventurera'),
    ).toBe('aventurera');
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=%20guia_2-A%20'),
    ).toBe('guia_2-A');
    expect(
      extraerPersonajeIdDesdeHash(`#/expedicion?personajeId=${'a'.repeat(64)}`),
    ).toBe('a'.repeat(64));
  });

  it('rechaza valores vacíos, sin parámetro o con más de 64 caracteres', () => {
    expect(extraerPersonajeIdDesdeHash('')).toBeNull();
    expect(extraerPersonajeIdDesdeHash('#/expedicion')).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?misionId=2'),
    ).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=%20%20'),
    ).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash(`#/expedicion?personajeId=${'a'.repeat(65)}`),
    ).toBeNull();
  });

  it('rechaza caracteres inválidos o intentos de inyección XSS', () => {
    expect(
      extraerPersonajeIdDesdeHash(
        '#/expedicion?personajeId=%3Cscript%3Ealert(1)%3C/script%3E',
      ),
    ).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=guia;drop'),
    ).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=guia/otra'),
    ).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=guía'),
    ).toBeNull();
    expect(
      extraerPersonajeIdDesdeHash('#/expedicion?personajeId=dos%20palabras'),
    ).toBeNull();
  });
});

describe('extraerMisionIdDesdeHash', () => {
  it('extrae enteros positivos y recorta espacios', () => {
    expect(extraerMisionIdDesdeHash('#/expedicion?misionId=7')).toBe(7);
    expect(
      extraerMisionIdDesdeHash('#/expedicion?personajeId=guia&misionId=%2042%20'),
    ).toBe(42);
  });

  it('devuelve null para cero, negativos, decimales o valores inválidos', () => {
    expect(extraerMisionIdDesdeHash('#/expedicion')).toBeNull();
    expect(extraerMisionIdDesdeHash('#/expedicion?misionId=0')).toBeNull();
    expect(extraerMisionIdDesdeHash('#/expedicion?misionId=-3')).toBeNull();
    expect(extraerMisionIdDesdeHash('#/expedicion?misionId=2.5')).toBeNull();
    expect(extraerMisionIdDesdeHash('#/expedicion?misionId=abc')).toBeNull();
  });
});

describe('calcularTiemposExpedicion', () => {
  it('calcula progreso intermedio, vencimiento y casos borde', () => {
    expect(calcularTiemposExpedicion(1_000, 10_000, 6_000)).toEqual({
      transcurridoMs: 5_000,
      restanteMs: 5_000,
      porcentaje: 50,
      finalizada: false,
    });

    expect(calcularTiemposExpedicion(1_000, 10_000, 15_000)).toEqual({
      transcurridoMs: 14_000,
      restanteMs: 0,
      porcentaje: 100,
      finalizada: true,
    });

    expect(calcularTiemposExpedicion(5_000, 10_000, 1_000)).toEqual({
      transcurridoMs: 0,
      restanteMs: 10_000,
      porcentaje: 0,
      finalizada: false,
    });

    expect(calcularTiemposExpedicion(1_000, 0, 1_000)).toEqual({
      transcurridoMs: 0,
      restanteMs: 0,
      porcentaje: 100,
      finalizada: true,
    });
  });
});

describe('estadoCierreExpedicion', () => {
  const windowOriginal = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    reiniciarEstadoCierrePruebas();
  });

  afterEach(() => {
    if (windowOriginal === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: windowOriginal,
        configurable: true,
        writable: true,
      });
    }
    reiniciarEstadoCierrePruebas();
  });

  it('deduplica cierres en curso y permite reintentar tras desmarcar', () => {
    expect(intentarMarcarCierreEnCurso(12)).toBe(true);
    expect(intentarMarcarCierreEnCurso(12)).toBe(false);
    expect(intentarMarcarCierreEnCurso(13)).toBe(true);

    desmarcarCierreEnCurso(12);
    expect(intentarMarcarCierreEnCurso(12)).toBe(true);
  });

  it('deduplica notificaciones por expedicionId', () => {
    expect(intentarMarcarNotificada(5)).toBe(true);
    expect(intentarMarcarNotificada(5)).toBe(false);
    expect(intentarMarcarNotificada(6)).toBe(true);
  });

  it('persiste y limpia el resumen en memoria y sessionStorage', () => {
    const storage = crearStorageMemoria();
    Object.defineProperty(globalThis, 'window', {
      value: { sessionStorage: storage },
      configurable: true,
      writable: true,
    });

    const resumen = crearResumenEjemplo(21);
    guardarResumenCierrePendiente(resumen);
    expect(obtenerResumenCierrePendiente()).toEqual(resumen);

    // Simula recarga rehidratando el estado en memoria desde sessionStorage.
    const crudo = storage.getItem('focus-rpg:resumen-cierre-expedicion');
    expect(crudo).not.toBeNull();

    reiniciarEstadoCierrePruebas();
    expect(obtenerResumenCierrePendiente()).toBeNull();

    reiniciarEstadoCierrePruebas();
    storage.setItem('focus-rpg:resumen-cierre-expedicion', crudo!);
    expect(obtenerResumenCierrePendiente()).toEqual(resumen);

    limpiarResumenCierrePendiente();
    expect(obtenerResumenCierrePendiente()).toBeNull();
    expect(storage.getItem('focus-rpg:resumen-cierre-expedicion')).toBeNull();
  });

  it('tolera JSON corrupto y errores de sessionStorage sin lanzar excepciones', () => {
    const storageCorrupto = crearStorageMemoria({
      'focus-rpg:resumen-cierre-expedicion': '{json invalido',
    });
    Object.defineProperty(globalThis, 'window', {
      value: { sessionStorage: storageCorrupto },
      configurable: true,
      writable: true,
    });

    expect(obtenerResumenCierrePendiente()).toBeNull();

    Object.defineProperty(globalThis, 'window', {
      value: {
        sessionStorage: {
          getItem() {
            throw new Error('Acceso bloqueado');
          },
          setItem() {
            throw new Error('Cuota llena');
          },
          removeItem() {
            throw new Error('Acceso bloqueado');
          },
        },
      },
      configurable: true,
      writable: true,
    });

    const resumen = crearResumenEjemplo(99);
    expect(() => guardarResumenCierrePendiente(resumen)).not.toThrow();
    expect(obtenerResumenCierrePendiente()).toEqual(resumen);
    expect(() => limpiarResumenCierrePendiente()).not.toThrow();
    expect(obtenerResumenCierrePendiente()).toBeNull();
  });
});
