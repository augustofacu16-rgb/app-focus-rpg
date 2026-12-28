import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import type { Respaldo } from '../domain/tipos';
import { BaseDatosFocus, inicializarBaseDatos } from './baseDatos';
import {
  esErrorCuotaAlmacenamiento,
  exportarRespaldo,
  formatearErrorAlmacenamiento,
  formatearTamanoBytes,
  importarRespaldo,
  leerArchivoRespaldo,
  obtenerDiagnosticoAlmacenamiento,
  validarRespaldo,
} from './respaldo';

let contador = 0;
const basesAbiertas: BaseDatosFocus[] = [];

function crearBasePrueba(): BaseDatosFocus {
  contador += 1;
  const base = new BaseDatosFocus(`focus-rpg-test-respaldo-${Date.now()}-${contador}`);
  basesAbiertas.push(base);
  return base;
}

afterEach(async () => {
  while (basesAbiertas.length > 0) {
    const base = basesAbiertas.pop();
    if (base) {
      await base.delete();
    }
  }
});

describe('respaldo JSON', () => {
  it('exporta, modifica y al importar restaura exactamente el estado previo', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const misionId = await base.misiones.add({
      fecha: '2026-12-23',
      titulo: 'Repasar notas de estudio',
      prioridad: 'del_dia',
      dificultad: 'media',
      estado: 'pendiente',
      creadaEn: 1700000000000,
    });

    const expedicionId = await base.expediciones.add({
      actividad: 'Sesión de enfoque',
      misionId,
      personajesIds: ['guia', 'aventurera'],
      duracionPlanificadaMs: 1500000,
      iniciadaEn: 1700000001000,
      finalizadaEn: 1700001501000,
      duracionRealMs: 1500000,
      estado: 'completada',
      xpGanada: 50,
      monedasGanadas: 25,
    });

    const libroId = await base.libros.add({
      titulo: 'El nombre del viento',
      autor: 'Patrick Rothfuss',
      paginasTotales: 800,
      paginaActual: 120,
      capituloActual: 'Capítulo 10',
      estado: 'leyendo',
      iniciadoEn: 1700000002000,
    });

    expect(libroId).toBeTypeOf('number');

    await base.registrosLectura.add({
      libroId: libroId!,
      fecha: '2026-12-23',
      minutos: 45,
      paginasLeidas: 30,
      capitulo: 'Capítulo 10',
      reflexion: 'Muy buen inicio.',
    });

    await base.recursos.update('principal', { monedas: 25, materiales: 3 });
    await base.edificios.update('biblioteca', { xp: 450 });
    await base.estadoJugador.put({
      id: 'principal',
      nombreJugador: 'Sofía',
      ultimaBienvenidaFecha: '2026-12-23',
      ultimaVisitaBibliotecaFecha: '2026-12-23',
      eventosVistosIds: ['cinematica-intro-demo'],
    });
    await base.progresoCampana.put({
      nivelId: 'nivel-1',
      superado: true,
      primeraVictoriaEn: 1700002000000,
      intentos: 2,
    });

    const respaldo = await exportarRespaldo(base);
    expect(respaldo.version).toBe(1);
    expect(respaldo.datos.expediciones[0].id).toBe(expedicionId);
    expect(respaldo.datos.estadoJugador?.[0]?.nombreJugador).toBe('Sofía');
    expect(respaldo.datos.estadoJugador?.[0]?.ultimaVisitaBibliotecaFecha).toBe(
      '2026-12-23',
    );
    expect(respaldo.datos.edificios[0].xp).toBe(450);
    expect(respaldo.datos.progresoCampana).toHaveLength(1);

    // Modificamos y borramos datos para comprobar la restauración completa.
    await base.misiones.clear();
    await base.expediciones.clear();
    await base.libros.clear();
    await base.registrosLectura.clear();
    await base.personajes.update('guia', { nivel: 99, xp: 999 });
    await base.recursos.update('principal', { monedas: 0, materiales: 0 });
    await base.edificios.update('biblioteca', {
      estadoVisual: 'recuperada',
      xp: 0,
    });
    await base.estadoJugador.clear();
    await base.progresoCampana.clear();

    await importarRespaldo(respaldo, base);

    const restaurado = await exportarRespaldo(base);
    expect(restaurado.datos).toEqual(respaldo.datos);
  });

  it('lanza un error en español si la versión del respaldo es inválida', async () => {
    const base = crearBasePrueba();
    const invalido = {
      version: 2,
      exportadoEn: new Date().toISOString(),
      datos: {
        misiones: [],
        expediciones: [],
        personajes: [],
        libros: [],
        registrosLectura: [],
        edificios: [],
        recursos: [],
      },
    } as unknown as Respaldo;

    await expect(importarRespaldo(invalido, base)).rejects.toThrow(
      /Versión de respaldo no compatible/i,
    );
  });

  it('lanza un error en español si falta alguna tabla en el respaldo', async () => {
    const base = crearBasePrueba();
    const incompleto = {
      version: 1,
      exportadoEn: new Date().toISOString(),
      datos: {
        misiones: [],
      },
    } as unknown as Respaldo;

    await expect(importarRespaldo(incompleto, base)).rejects.toThrow(
      /falta la tabla/i,
    );
  });

  it('importa respaldos v1 previos sin estadoJugador de forma retrocompatible', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const respaldoSinEstado: Respaldo = {
      version: 1,
      exportadoEn: '2026-12-23T12:00:00.000Z',
      datos: {
        misiones: [],
        expediciones: [],
        personajes: [],
        libros: [],
        registrosLectura: [],
        edificios: [],
        recursos: [{ id: 'principal', monedas: 15, materiales: 2 }],
      },
    };

    await importarRespaldo(respaldoSinEstado, base);
    expect(await base.estadoJugador.toArray()).toEqual([]);
    expect(await base.progresoCampana.toArray()).toEqual([]);
    expect(await base.recursos.get('principal')).toEqual({
      id: 'principal',
      monedas: 15,
      materiales: 2,
    });
  });

  it('valida campos v3 (progresoCampana, ultimaVisitaBibliotecaFecha y edificios.xp) y rechaza formatos corruptos', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);
    const respaldoBase = await exportarRespaldo(base);

    const conVisitaInvalida = structuredClone(respaldoBase);
    conVisitaInvalida.datos.estadoJugador = [
      {
        id: 'principal',
        ultimaVisitaBibliotecaFecha: '2026-02-30',
        eventosVistosIds: [],
      },
    ];
    expect(() => validarRespaldo(conVisitaInvalida)).toThrow(
      /ultimaVisitaBibliotecaFecha/i,
    );

    const conXpEdificioNegativa = structuredClone(respaldoBase);
    conXpEdificioNegativa.datos.edificios[0].xp = -10;
    expect(() => validarRespaldo(conXpEdificioNegativa)).toThrow(
      /"xp" en "edificios" \(#1\)/,
    );

    const conProgresoInvalido = structuredClone(respaldoBase);
    conProgresoInvalido.datos.progresoCampana = [
      {
        nivelId: 'nivel-1',
        superado: 'si' as never,
        intentos: 1,
      },
    ];
    expect(() => validarRespaldo(conProgresoInvalido)).toThrow(
      /"superado" en "progresoCampana" \(#1\)/,
    );

    const conIntentosDecimales = structuredClone(respaldoBase);
    conIntentosDecimales.datos.progresoCampana = [
      {
        nivelId: 'nivel-1',
        superado: false,
        intentos: 1.5,
      },
    ];
    expect(() => validarRespaldo(conIntentosDecimales)).toThrow(
      /"intentos" en "progresoCampana" \(#1\)/,
    );
  });

  it('importa respaldos v2 con estadoJugador sin nombreJugador de forma retrocompatible', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const respaldoSinNombre: Respaldo = {
      version: 1,
      exportadoEn: '2026-12-23T12:00:00.000Z',
      datos: {
        misiones: [],
        expediciones: [],
        personajes: [],
        libros: [],
        registrosLectura: [],
        edificios: [],
        recursos: [{ id: 'principal', monedas: 10, materiales: 1 }],
        estadoJugador: [
          {
            id: 'principal',
            ultimaBienvenidaFecha: '2026-12-23',
            eventosVistosIds: ['ev-1'],
          },
        ],
      },
    };

    await importarRespaldo(respaldoSinNombre, base);
    expect(await base.estadoJugador.get('principal')).toEqual({
      id: 'principal',
      ultimaBienvenidaFecha: '2026-12-23',
      eventosVistosIds: ['ev-1'],
    });
  });

  it('lee y valida un archivo JSON de respaldo desde File', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);
    const respaldo = await exportarRespaldo(base);
    const archivoValido = new File([JSON.stringify(respaldo)], 'respaldo.json', {
      type: 'application/json',
    });

    const leido = await leerArchivoRespaldo(archivoValido);
    expect(leido.version).toBe(1);
    expect(leido.datos.personajes).toHaveLength(3);

    const archivoCorrupto = new File(['{no valido'], 'corrupto.json', {
      type: 'application/json',
    });
    await expect(leerArchivoRespaldo(archivoCorrupto)).rejects.toThrow(
      /no contiene un JSON válido/i,
    );
  });

  it('rechaza archivos de respaldo mayores a 5 MB', async () => {
    const archivoGrande = {
      size: 5 * 1024 * 1024 + 1,
      text: async () => '{}',
    } as unknown as File;

    await expect(leerArchivoRespaldo(archivoGrande)).rejects.toThrow(/5 MB/i);
  });

  it('rechaza respaldos con números negativos/no-finitos o fechas corruptas', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const respaldoBase = await exportarRespaldo(base);

    const conMonedasNegativas = structuredClone(respaldoBase);
    conMonedasNegativas.datos.recursos[0].monedas = -10;
    await expect(importarRespaldo(conMonedasNegativas, base)).rejects.toThrow(
      /monedas/i,
    );

    const conXpInfinita = structuredClone(respaldoBase);
    conXpInfinita.datos.personajes[0].xp = Number.POSITIVE_INFINITY;
    await expect(importarRespaldo(conXpInfinita, base)).rejects.toThrow(/xp/i);

    const conFechaCorrupta = structuredClone(respaldoBase);
    conFechaCorrupta.datos.misiones.push({
      fecha: '2026-02-29',
      titulo: 'Inválida',
      prioridad: 'normal',
      dificultad: 'baja',
      estado: 'pendiente',
      creadaEn: 1700000000000,
    });
    await expect(importarRespaldo(conFechaCorrupta, base)).rejects.toThrow(
      /AAAA-MM-DD/i,
    );

    const conLecturaNegativa = structuredClone(respaldoBase);
    conLecturaNegativa.datos.registrosLectura.push({
      libroId: 1,
      fecha: '2026-12-23',
      minutos: -5,
      paginasLeidas: 10,
    });
    await expect(importarRespaldo(conLecturaNegativa, base)).rejects.toThrow(
      /minutos/i,
    );
  });

  it('rechaza respaldos con nombreJugador inválido en estadoJugador', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const respaldoBase = await exportarRespaldo(base);

    for (const nombreInvalido of [
      '',
      '   ',
      'a'.repeat(41),
      'Ana\nBelén',
      'Ana\x00',
      123 as unknown as string,
      null as unknown as string,
    ]) {
      const conNombreInvalido = structuredClone(respaldoBase);
      conNombreInvalido.datos.estadoJugador = [
        {
          id: 'principal',
          nombreJugador: nombreInvalido,
          eventosVistosIds: [],
        },
      ];

      await expect(importarRespaldo(conNombreInvalido, base)).rejects.toThrow(
        /"nombreJugador" en "estadoJugador" \(#1\)/,
      );
    }
  });

  it('rechaza valores enum inválidos y textos vacíos requeridos en cada tabla (T-09.1)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);
    const respaldoBase = await exportarRespaldo(base);

    const misionPrioridadInvalida = structuredClone(respaldoBase);
    misionPrioridadInvalida.datos.misiones.push({
      id: 1,
      fecha: '2026-12-23',
      titulo: 'Prueba',
      prioridad: 'urgente' as never,
      dificultad: 'media',
      estado: 'pendiente',
      creadaEn: 1_700_000_000_000,
    });
    expect(() => validarRespaldo(misionPrioridadInvalida)).toThrow(
      /"prioridad" en "misiones" \(#1\)/,
    );

    const misionDificultadInvalida = structuredClone(respaldoBase);
    misionDificultadInvalida.datos.misiones.push({
      id: 1,
      fecha: '2026-12-23',
      titulo: 'Prueba',
      prioridad: 'normal',
      dificultad: 'epica' as never,
      estado: 'pendiente',
      creadaEn: 1_700_000_000_000,
    });
    expect(() => validarRespaldo(misionDificultadInvalida)).toThrow(
      /"dificultad" en "misiones" \(#1\)/,
    );

    const misionEstadoInvalido = structuredClone(respaldoBase);
    misionEstadoInvalido.datos.misiones.push({
      id: 1,
      fecha: '2026-12-23',
      titulo: 'Prueba',
      prioridad: 'normal',
      dificultad: 'baja',
      estado: 'archivada' as never,
      creadaEn: 1_700_000_000_000,
    });
    expect(() => validarRespaldo(misionEstadoInvalido)).toThrow(
      /"estado" en "misiones" \(#1\)/,
    );

    const misionTituloVacio = structuredClone(respaldoBase);
    misionTituloVacio.datos.misiones.push({
      id: 1,
      fecha: '2026-12-23',
      titulo: '   ',
      prioridad: 'normal',
      dificultad: 'baja',
      estado: 'pendiente',
      creadaEn: 1_700_000_000_000,
    });
    expect(() => validarRespaldo(misionTituloVacio)).toThrow(
      /"titulo" en "misiones" \(#1\)/,
    );

    const expEstadoInvalido = structuredClone(respaldoBase);
    expEstadoInvalido.datos.expediciones.push({
      id: 1,
      actividad: 'Enfoque',
      personajesIds: ['guia'],
      duracionPlanificadaMs: 60_000,
      iniciadaEn: 1_700_000_000_000,
      duracionRealMs: 60_000,
      estado: 'cancelada' as never,
      xpGanada: 0,
      monedasGanadas: 0,
    });
    expect(() => validarRespaldo(expEstadoInvalido)).toThrow(
      /"estado" en "expediciones" \(#1\)/,
    );

    const expActividadVacia = structuredClone(respaldoBase);
    expActividadVacia.datos.expediciones.push({
      id: 1,
      actividad: '',
      personajesIds: ['guia'],
      duracionPlanificadaMs: 60_000,
      iniciadaEn: 1_700_000_000_000,
      duracionRealMs: 0,
      estado: 'activa',
      xpGanada: 0,
      monedasGanadas: 0,
    });
    expect(() => validarRespaldo(expActividadVacia)).toThrow(
      /"actividad" en "expediciones" \(#1\)/,
    );

    const pjRolInvalido = structuredClone(respaldoBase);
    pjRolInvalido.datos.personajes[0].rol = 'mago' as never;
    expect(() => validarRespaldo(pjRolInvalido)).toThrow(
      /"rol" en "personajes" \(#1\)/,
    );

    const pjNombreVacio = structuredClone(respaldoBase);
    pjNombreVacio.datos.personajes[0].nombre = '  ';
    expect(() => validarRespaldo(pjNombreVacio)).toThrow(
      /"nombre" en "personajes" \(#1\)/,
    );

    const libroEstadoInvalido = structuredClone(respaldoBase);
    libroEstadoInvalido.datos.libros.push({
      id: 1,
      titulo: 'Libro',
      paginaActual: 0,
      estado: 'pendiente' as never,
      iniciadoEn: 1_700_000_000_000,
    });
    expect(() => validarRespaldo(libroEstadoInvalido)).toThrow(
      /"estado" en "libros" \(#1\)/,
    );

    const libroTituloVacio = structuredClone(respaldoBase);
    libroTituloVacio.datos.libros.push({
      id: 1,
      titulo: '',
      paginaActual: 0,
      estado: 'leyendo',
      iniciadoEn: 1_700_000_000_000,
    });
    expect(() => validarRespaldo(libroTituloVacio)).toThrow(
      /"titulo" en "libros" \(#1\)/,
    );

    const edificioTipoInvalido = structuredClone(respaldoBase);
    edificioTipoInvalido.datos.edificios[0].tipo = 'taberna' as never;
    expect(() => validarRespaldo(edificioTipoInvalido)).toThrow(
      /"tipo" en "edificios" \(#1\)/,
    );

    const edificioVisualInvalido = structuredClone(respaldoBase);
    edificioVisualInvalido.datos.edificios[0].estadoVisual = 'ruinas' as never;
    expect(() => validarRespaldo(edificioVisualInvalido)).toThrow(
      /"estadoVisual" en "edificios" \(#1\)/,
    );

    const recursoIdVacio = structuredClone(respaldoBase);
    recursoIdVacio.datos.recursos[0].id = '  ';
    expect(() => validarRespaldo(recursoIdVacio)).toThrow(
      /"id" en "recursos" \(#1\)/,
    );

    const estadoIdVacio = structuredClone(respaldoBase);
    estadoIdVacio.datos.estadoJugador = [{ id: '', eventosVistosIds: [] }];
    expect(() => validarRespaldo(estadoIdVacio)).toThrow(
      /"id" en "estadoJugador" \(#1\)/,
    );
  });

  it('valida integridad referencial de libroId, personajesIds y misionId (T-09.1)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);
    const respaldoBase = await exportarRespaldo(base);

    const conLibroHuerfano = structuredClone(respaldoBase);
    conLibroHuerfano.datos.registrosLectura.push({
      libroId: 99,
      fecha: '2026-12-23',
      minutos: 20,
      paginasLeidas: 10,
    });
    expect(() => validarRespaldo(conLibroHuerfano)).toThrow(
      /"libroId" \(99\) en "registrosLectura" \(#1\)/,
    );

    const conPersonajesTipoInvalido = structuredClone(respaldoBase);
    conPersonajesTipoInvalido.datos.expediciones.push({
      id: 1,
      actividad: 'Enfoque',
      personajesIds: 'guia' as never,
      duracionPlanificadaMs: 60_000,
      iniciadaEn: 1_700_000_000_000,
      duracionRealMs: 0,
      estado: 'activa',
      xpGanada: 0,
      monedasGanadas: 0,
    });
    expect(() => validarRespaldo(conPersonajesTipoInvalido)).toThrow(
      /"personajesIds" en "expediciones" \(#1\)/,
    );

    const conPersonajeInexistente = structuredClone(respaldoBase);
    conPersonajeInexistente.datos.expediciones.push({
      id: 1,
      actividad: 'Enfoque',
      personajesIds: ['fantasma'],
      duracionPlanificadaMs: 60_000,
      iniciadaEn: 1_700_000_000_000,
      duracionRealMs: 0,
      estado: 'activa',
      xpGanada: 0,
      monedasGanadas: 0,
    });
    expect(() => validarRespaldo(conPersonajeInexistente)).toThrow(
      /personaje "fantasma" en "expediciones" \(#1\)/,
    );

    const conMisionHuerfana = structuredClone(respaldoBase);
    conMisionHuerfana.datos.expediciones.push({
      id: 1,
      actividad: 'Enfoque',
      misionId: 42,
      personajesIds: ['guia'],
      duracionPlanificadaMs: 60_000,
      iniciadaEn: 1_700_000_000_000,
      duracionRealMs: 0,
      estado: 'activa',
      xpGanada: 0,
      monedasGanadas: 0,
    });
    expect(() => validarRespaldo(conMisionHuerfana)).toThrow(
      /"misionId" \(42\) en "expediciones" \(#1\)/,
    );
  });

  it('detecta errores de cuota, formatea mensajes y tamaños de almacenamiento (T-09.2)', async () => {
    const quotaDom = new Error('cuota llena');
    quotaDom.name = 'QuotaExceededError';
    const quotaFirefox = { name: 'NS_ERROR_DOM_QUOTA_REACHED' };
    const quotaDexie = new Dexie.QuotaExceededError('sin espacio');
    const quotaEnvuelta = { name: 'UnknownError', inner: quotaDom };
    const errorComun = new Error('Fallo genérico');

    expect(esErrorCuotaAlmacenamiento(quotaDom)).toBe(true);
    expect(esErrorCuotaAlmacenamiento(quotaFirefox)).toBe(true);
    expect(esErrorCuotaAlmacenamiento(quotaDexie)).toBe(true);
    expect(esErrorCuotaAlmacenamiento(quotaEnvuelta)).toBe(true);
    expect(esErrorCuotaAlmacenamiento(errorComun)).toBe(false);
    expect(esErrorCuotaAlmacenamiento(null)).toBe(false);

    const mensajeCuota = formatearErrorAlmacenamiento(
      quotaDexie,
      'Respaldo por defecto',
    );
    expect(mensajeCuota).toMatch(/respaldo JSON/i);
    expect(mensajeCuota).toMatch(/portadas/i);
    expect(formatearErrorAlmacenamiento(errorComun, 'Respaldo')).toBe(
      'Fallo genérico',
    );
    expect(formatearErrorAlmacenamiento('texto', 'Respaldo')).toBe('Respaldo');

    expect(formatearTamanoBytes(0)).toBe('0 B');
    expect(formatearTamanoBytes(512)).toBe('512 B');
    expect(formatearTamanoBytes(1536)).toBe('1,5 KB');
    expect(formatearTamanoBytes(2.5 * 1024 * 1024)).toBe('2,5 MB');

    const diagnostico = await obtenerDiagnosticoAlmacenamiento();
    expect(typeof diagnostico.disponible).toBe('boolean');
    expect(diagnostico.usadoBytes).toBeGreaterThanOrEqual(0);
    expect(diagnostico.cuotaBytes).toBeGreaterThanOrEqual(0);
    expect(diagnostico.porcentajeUsado).toBeGreaterThanOrEqual(0);
  });
});
