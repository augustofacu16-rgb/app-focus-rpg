import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDatosFocus, inicializarBaseDatos } from './baseDatos';
import {
  completarLibro,
  completarMisionSinTemporizador,
  crearLibro,
  crearMision,
  editarLibro,
  editarMision,
  editarSesionLectura,
  eliminarLibro,
  eliminarMision,
  eliminarSesionLectura,
  finalizarExpedicion,
  iniciarExpedicion,
  marcarEventosVistos,
  posponerMisionParaManana,
  reactivarMisionHoy,
  registrarBienvenidaDiaria,
  registrarSesionLectura,
} from './operaciones';

let contador = 0;
const basesAbiertas: BaseDatosFocus[] = [];

function crearBasePrueba(): BaseDatosFocus {
  contador += 1;
  const base = new BaseDatosFocus(
    `focus-rpg-test-operaciones-${Date.now()}-${contador}`,
  );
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

describe('operaciones de misiones', () => {
  it('permite crear, editar, posponer, reactivar y eliminar sin penalización', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const id = await crearMision(
      {
        titulo: 'Ordenar escritorio',
        prioridad: 'normal',
        dificultad: 'baja',
        fecha: '2026-12-23',
      },
      base,
    );

    await editarMision(
      id,
      { titulo: 'Ordenar escritorio completo', prioridad: 'del_dia' },
      base,
    );
    await posponerMisionParaManana(id, '2026-12-23', base);

    let mision = await base.misiones.get(id);
    expect(mision?.estado).toBe('pospuesta');
    expect(mision?.fecha).toBe('2026-12-24');

    await reactivarMisionHoy(id, '2026-12-24', base);
    mision = await base.misiones.get(id);
    expect(mision?.estado).toBe('pendiente');
    expect(mision?.fecha).toBe('2026-12-24');

    await eliminarMision(id, base);
    expect(await base.misiones.get(id)).toBeUndefined();
  });

  it('completa una misión de forma idempotente acreditando monedas, vínculo y XP', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const id = await crearMision(
      {
        titulo: 'Estudiar capítulo 1',
        prioridad: 'del_dia',
        dificultad: 'alta',
        fecha: '2026-12-23',
      },
      base,
    );

    const primero = await completarMisionSinTemporizador(id, base);
    expect(primero.yaCompletada).toBe(false);
    expect(primero.xpGanada).toBe(53);
    expect(primero.monedasGanadas).toBe(30);
    expect(primero.puntosVinculoGuia).toBe(11);

    const segundo = await completarMisionSinTemporizador(id, base);
    expect(segundo.yaCompletada).toBe(true);
    expect(segundo.xpGanada).toBe(0);

    const recursos = await base.recursos.get('principal');
    expect(recursos?.monedas).toBe(30);

    const guia = await base.personajes.get('guia');
    expect(guia?.puntosVinculo).toBe(11);
    expect(guia?.xp).toBe(0);

    const aventurera = await base.personajes.get('aventurera');
    expect(aventurera?.xp).toBe(53);
    expect(aventurera?.nivel).toBe(1);
  });
});

describe('operaciones de expediciones', () => {
  it('impide iniciar más de una expedición activa y valida participantes', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Sin equipo',
          personajesIds: [],
          duracionPlanificadaMin: 25,
        },
        base,
      ),
    ).rejects.toThrow(/entre 1 y 3/i);

    await iniciarExpedicion(
      {
        actividad: 'Bloque profundo',
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 25,
        ahoraMs: 1_700_000_000_000,
      },
      base,
    );

    await expect(
      iniciarExpedicion(
        {
          actividad: 'Otra simultánea',
          personajesIds: ['guia'],
          duracionPlanificadaMin: 15,
        },
        base,
      ),
    ).rejects.toThrow(/Ya hay una expedición activa/i);
  });

  it('finaliza una expedición idempotentemente y acredita XP, vínculo, monedas y materiales', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const inicio = new Date(2026, 11, 23, 10, 0, 0).getTime();
    const id = await iniciarExpedicion(
      {
        actividad: 'Preparar presentación',
        personajesIds: ['aventurera', 'bibliotecaria'],
        duracionPlanificadaMin: 60,
        ahoraMs: inicio,
      },
      base,
    );

    const res = await finalizarExpedicion(
      id,
      {
        interrumpida: false,
        ahoraMs: inicio + 60 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    expect(res.yaFinalizada).toBe(false);
    expect(res.estado).toBe('completada');
    expect(res.xpGanada).toBe(120);
    expect(res.monedasGanadas).toBe(60);
    expect(res.materialesGanados).toBe(4);
    expect(res.puntosVinculoGanados).toBe(12);
    expect(res.subidasNivel).toHaveLength(2);

    const repetido = await finalizarExpedicion(
      id,
      {
        interrumpida: false,
        ahoraMs: inicio + 90 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );
    expect(repetido.yaFinalizada).toBe(true);

    const aventurera = await base.personajes.get('aventurera');
    expect(aventurera?.nivel).toBe(2);
    expect(aventurera?.xp).toBe(20);
    expect(aventurera?.puntosVinculo).toBe(12);

    const recursos = await base.recursos.get('principal');
    expect(recursos).toEqual({ id: 'principal', monedas: 60, materiales: 4 });
  });

  it('aplica tope diario y rendimiento decreciente tras 240 minutos previos', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const inicio1 = new Date(2026, 11, 23, 8, 0, 0).getTime();
    const id1 = await iniciarExpedicion(
      {
        actividad: 'Sesión larga',
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 240,
        ahoraMs: inicio1,
      },
      base,
    );
    await finalizarExpedicion(
      id1,
      {
        interrumpida: false,
        ahoraMs: inicio1 + 240 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    const inicio2 = new Date(2026, 11, 23, 14, 0, 0).getTime();
    const id2 = await iniciarExpedicion(
      {
        actividad: 'Sesión extra',
        personajesIds: ['aventurera'],
        duracionPlanificadaMin: 30,
        ahoraMs: inicio2,
      },
      base,
    );
    const res2 = await finalizarExpedicion(
      id2,
      {
        interrumpida: false,
        ahoraMs: inicio2 + 30 * 60_000,
        fechaHoyISO: '2026-12-23',
      },
      base,
    );

    expect(res2.aplicoTopeDiario).toBe(true);
    // 30 min al 50% = 15 min ponderados, con racha de 1% (1 día activo)
    expect(res2.xpGanada).toBe(Math.round(15 * 2 * 1.01));
  });
});

describe('operaciones de biblioteca y estado diario', () => {
  it('gestiona libros, sesiones de lectura, edición, eliminación y restauración', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const libroId = await crearLibro(
      {
        titulo: 'Clean Code',
        autor: 'Robert Martin',
        paginasTotales: 100,
        portada: 'base-azul',
      },
      base,
    );

    await editarLibro(libroId, { paginasTotales: 120 }, base);

    const s1 = await registrarSesionLectura(
      {
        libroId,
        minutos: 60,
        paginasLeidas: 40,
        capitulo: 'Cap. 1',
        fecha: '2026-12-23',
      },
      base,
    );
    expect(s1.estadoBiblioteca).toBe('danada');
    expect(s1.puntosVinculoGanados).toBe(12);

    await editarSesionLectura(
      s1.registroId,
      { minutos: 90, paginasLeidas: 50 },
      base,
    );
    let libro = await base.libros.get(libroId);
    expect(libro?.paginaActual).toBe(50);

    let biblio = await base.edificios.get('biblioteca');
    expect(biblio?.minutosTotales).toBe(90);

    const completado = await completarLibro(libroId, 'Excelente lectura.', base);
    expect(completado.yaCompletado).toBe(false);
    expect(completado.estadoBiblioteca).toBe('parcial');
    expect(completado.cambioEstado).toBe(true);
    expect(completado.bonificacionVinculo).toBe(25);

    const recompletado = await completarLibro(libroId, 'Otra nota', base);
    expect(recompletado.yaCompletado).toBe(true);

    const bibliotecaria = await base.personajes.get('bibliotecaria');
    expect(bibliotecaria?.puntosVinculo).toBe(37);

    await eliminarSesionLectura(s1.registroId, base);
    biblio = await base.edificios.get('biblioteca');
    expect(biblio?.minutosTotales).toBe(0);

    await eliminarLibro(libroId, base);
    libro = await base.libros.get(libroId);
    expect(libro).toBeUndefined();
    biblio = await base.edificios.get('biblioteca');
    expect(biblio?.estadoVisual).toBe('danada');
    expect(biblio?.librosCompletados).toBe(0);
  });

  it('persiste bienvenida diaria y deduplica eventos vistos (OPEN-07)', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await registrarBienvenidaDiaria('2026-12-23', base);
    await marcarEventosVistos(['ev-1', 'ev-2'], base);
    await marcarEventosVistos(['ev-2', 'ev-3'], base);

    const estado = await base.estadoJugador.get('principal');
    expect(estado).toEqual({
      id: 'principal',
      ultimaBienvenidaFecha: '2026-12-23',
      eventosVistosIds: ['ev-1', 'ev-2', 'ev-3'],
    });
  });
});
