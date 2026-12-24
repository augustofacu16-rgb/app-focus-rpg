import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { Respaldo } from '../domain/tipos';
import { BaseDatosFocus, inicializarBaseDatos } from './baseDatos';
import {
  exportarRespaldo,
  importarRespaldo,
  leerArchivoRespaldo,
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
    await base.estadoJugador.put({
      id: 'principal',
      nombreJugador: 'Sofía',
      ultimaBienvenidaFecha: '2026-12-23',
      eventosVistosIds: ['cinematica-intro-demo'],
    });

    const respaldo = await exportarRespaldo(base);
    expect(respaldo.version).toBe(1);
    expect(respaldo.datos.expediciones[0].id).toBe(expedicionId);
    expect(respaldo.datos.estadoJugador?.[0]?.nombreJugador).toBe('Sofía');

    // Modificamos y borramos datos para comprobar la restauración completa.
    await base.misiones.clear();
    await base.expediciones.clear();
    await base.libros.clear();
    await base.registrosLectura.clear();
    await base.personajes.update('guia', { nivel: 99, xp: 999 });
    await base.recursos.update('principal', { monedas: 0, materiales: 0 });
    await base.edificios.update('biblioteca', { estadoVisual: 'recuperada' });
    await base.estadoJugador.clear();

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
    expect(await base.recursos.get('principal')).toEqual({
      id: 'principal',
      monedas: 15,
      materiales: 2,
    });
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
});
