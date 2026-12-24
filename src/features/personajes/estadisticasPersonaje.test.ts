import { describe, expect, it } from 'vitest';
import type {
  Expedicion,
  Libro,
  Mision,
  Personaje,
  RegistroLectura,
} from '../../domain/tipos';
import {
  calcularDuracionAcreditableExpedicionMs,
  calcularEstadisticasPersonaje,
  formatearDuracionLegible,
  type ContextoEstadisticasPersonaje,
} from './estadisticasPersonaje';

const MINUTO_MS = 60_000;

function crearContextoVacio(
  extra: Partial<ContextoEstadisticasPersonaje> = {},
): ContextoEstadisticasPersonaje {
  return {
    expediciones: [],
    misiones: [],
    libros: [],
    registrosLectura: [],
    ...extra,
  };
}

function crearExpedicion(parcial: Partial<Expedicion> = {}): Expedicion {
  return {
    id: 1,
    actividad: 'Estudio',
    personajesIds: ['av-1'],
    duracionPlanificadaMs: 30 * MINUTO_MS,
    iniciadaEn: 1_000_000,
    finalizadaEn: 1_000_000 + 30 * MINUTO_MS,
    duracionRealMs: 30 * MINUTO_MS,
    estado: 'completada',
    xpGanada: 60,
    monedasGanadas: 30,
    materialesGanados: 2,
    puntosVinculoGanados: 5,
    ...parcial,
  };
}

function crearPersonaje(parcial: Partial<Personaje> = {}): Personaje {
  return {
    id: 'av-1',
    nombre: 'Lyra',
    rol: 'aventurero',
    nivel: 1,
    xp: 0,
    puntosVinculo: 0,
    nivelVinculo: 0,
    ...parcial,
  };
}

describe('calcularDuracionAcreditableExpedicionMs', () => {
  it('retorna 0 para expediciones activas', () => {
    const activa = crearExpedicion({
      estado: 'activa',
      duracionPlanificadaMs: 45 * MINUTO_MS,
      duracionRealMs: 12 * MINUTO_MS,
    });
    expect(calcularDuracionAcreditableExpedicionMs(activa)).toBe(0);
  });

  it('acota las expediciones interrumpidas a la duración planificada', () => {
    const interrumpidaNormal = crearExpedicion({
      estado: 'interrumpida',
      duracionPlanificadaMs: 40 * MINUTO_MS,
      duracionRealMs: 15 * MINUTO_MS,
    });
    const interrumpidaExcedida = crearExpedicion({
      estado: 'interrumpida',
      duracionPlanificadaMs: 25 * MINUTO_MS,
      duracionRealMs: 50 * MINUTO_MS,
    });
    expect(calcularDuracionAcreditableExpedicionMs(interrumpidaNormal)).toBe(
      15 * MINUTO_MS,
    );
    expect(calcularDuracionAcreditableExpedicionMs(interrumpidaExcedida)).toBe(
      25 * MINUTO_MS,
    );
  });

  it('usa la duración planificada para expediciones completadas', () => {
    const completada = crearExpedicion({
      estado: 'completada',
      duracionPlanificadaMs: 60 * MINUTO_MS,
      duracionRealMs: 65 * MINUTO_MS,
    });
    expect(calcularDuracionAcreditableExpedicionMs(completada)).toBe(
      60 * MINUTO_MS,
    );
  });

  it('evita duraciones negativas', () => {
    const negativa = crearExpedicion({
      estado: 'interrumpida',
      duracionPlanificadaMs: -100,
      duracionRealMs: -50,
    });
    expect(calcularDuracionAcreditableExpedicionMs(negativa)).toBe(0);
  });
});

describe('formatearDuracionLegible', () => {
  it('formatea solo minutos cuando no hay horas completas', () => {
    expect(formatearDuracionLegible(0)).toBe('0 min');
    expect(formatearDuracionLegible(59_999)).toBe('0 min');
    expect(formatearDuracionLegible(25 * MINUTO_MS)).toBe('25 min');
  });

  it('formatea solo horas cuando los minutos restantes son cero', () => {
    expect(formatearDuracionLegible(60 * MINUTO_MS)).toBe('1 h');
    expect(formatearDuracionLegible(180 * MINUTO_MS)).toBe('3 h');
  });

  it('formatea horas y minutos cuando ambos son mayores que cero', () => {
    expect(formatearDuracionLegible(95 * MINUTO_MS)).toBe('1 h 35 min');
    expect(formatearDuracionLegible(121 * MINUTO_MS)).toBe('2 h 1 min');
  });

  it('trata valores negativos como 0 min', () => {
    expect(formatearDuracionLegible(-5 * MINUTO_MS)).toBe('0 min');
  });
});

describe('calcularEstadisticasPersonaje', () => {
  it('maneja un personaje sin actividad sin producir NaN', () => {
    const personaje = crearPersonaje();
    const res = calcularEstadisticasPersonaje(personaje, crearContextoVacio());

    expect(res.nivel).toBe(1);
    expect(res.xpActual).toBe(0);
    expect(res.xpSiguienteNivel).toBe(100);
    expect(res.xpFaltante).toBe(100);
    expect(res.porcentajeXp).toBe(0);
    expect(res.xpTotalHistorica).toBe(0);

    expect(res.nivelVinculo).toBe(0);
    expect(res.puntosVinculoTotales).toBe(0);
    expect(res.puntosEnNivelActual).toBe(0);
    expect(res.puntosPorNivel).toBe(50);
    expect(res.puntosFaltantesVinculo).toBe(50);
    expect(res.porcentajeVinculo).toBe(0);

    expect(res.totalExpediciones).toBe(0);
    expect(res.completadas).toBe(0);
    expect(res.interrumpidas).toBe(0);
    expect(res.activas).toBe(0);
    expect(res.tasaFinalizacionPorcentaje).toBe(0);
    expect(res.tiempoTotalMs).toBe(0);
    expect(res.duracionPromedioMs).toBe(0);
    expect(res.expedicionMasLargaMs).toBe(0);
    expect(res.xpGeneradaExpediciones).toBe(0);
    expect(res.monedasGeneradasExpediciones).toBe(0);
    expect(res.materialesGeneradosExpediciones).toBe(0);
    expect(res.vinculoGeneradoExpediciones).toBe(0);
    expect(res.ultimasExpediciones).toEqual([]);
    expect(res.ultimaExpedicionEn).toBeUndefined();
    expect(res.expedicionEnCurso).toBeUndefined();
    expect(res.metricasRol).toEqual({
      rol: 'aventurero',
      misionesCompletadasConXp: 0,
      porcentajeParticipacionExpediciones: 0,
    });

    for (const valor of Object.values(res)) {
      if (typeof valor === 'number') {
        expect(Number.isNaN(valor)).toBe(false);
      }
    }
  });

  it('calcula xpTotalHistorica multinivel y progreso de vínculo', () => {
    // Nivel 1 = 100, Nivel 2 = 125, Nivel 3 requiere 156.
    const personaje = crearPersonaje({
      nivel: 3,
      xp: 78,
      puntosVinculo: 125,
      nivelVinculo: 2,
    });
    const res = calcularEstadisticasPersonaje(personaje, crearContextoVacio());

    expect(res.nivel).toBe(3);
    expect(res.xpActual).toBe(78);
    expect(res.xpSiguienteNivel).toBe(156);
    expect(res.xpFaltante).toBe(78);
    expect(res.porcentajeXp).toBe(50);
    expect(res.xpTotalHistorica).toBe(100 + 125 + 78);

    expect(res.nivelVinculo).toBe(2);
    expect(res.puntosVinculoTotales).toBe(125);
    expect(res.puntosEnNivelActual).toBe(25);
    expect(res.puntosPorNivel).toBe(50);
    expect(res.puntosFaltantesVinculo).toBe(25);
    expect(res.porcentajeVinculo).toBe(50);
  });

  it('consolida expediciones mixtas, deduplica IDs, limita a 5 y detecta la activa', () => {
    const personaje = crearPersonaje({ id: 'av-1', rol: 'aventurero' });
    const expediciones: Expedicion[] = [
      // Duplicado de personaje en personajesIds: solo debe contarse una vez.
      crearExpedicion({
        id: 1,
        personajesIds: ['av-1', 'av-1', 'av-2'],
        estado: 'completada',
        duracionPlanificadaMs: 20 * MINUTO_MS,
        duracionRealMs: 22 * MINUTO_MS,
        iniciadaEn: 1_000,
        finalizadaEn: 1_000 + 20 * MINUTO_MS,
        xpGanada: 40,
        monedasGanadas: 20,
        materialesGanados: undefined,
        puntosVinculoGanados: undefined,
      }),
      crearExpedicion({
        id: 2,
        personajesIds: ['av-1'],
        estado: 'interrumpida',
        duracionPlanificadaMs: 30 * MINUTO_MS,
        duracionRealMs: 10 * MINUTO_MS,
        iniciadaEn: 2_000_000,
        finalizadaEn: 2_000_000 + 10 * MINUTO_MS,
        xpGanada: 10,
        monedasGanadas: 5,
        materialesGanados: 1,
        puntosVinculoGanados: 2,
      }),
      crearExpedicion({
        id: 3,
        personajesIds: ['av-1'],
        estado: 'completada',
        duracionPlanificadaMs: 60 * MINUTO_MS,
        duracionRealMs: 60 * MINUTO_MS,
        iniciadaEn: 3_000_000,
        finalizadaEn: 5_000_000,
        xpGanada: 120,
        monedasGanadas: 60,
        materialesGanados: 4,
        puntosVinculoGanados: 10,
      }),
      // Desempate por id desc con la id: 3 (ambas con finalizadaEn = 5_000_000).
      crearExpedicion({
        id: 4,
        personajesIds: ['av-1'],
        estado: 'completada',
        duracionPlanificadaMs: 45 * MINUTO_MS,
        duracionRealMs: 50 * MINUTO_MS,
        iniciadaEn: 4_000_000,
        finalizadaEn: 5_000_000,
        xpGanada: 90,
        monedasGanadas: 45,
        materialesGanados: 3,
        puntosVinculoGanados: 8,
      }),
      // Interrumpida cuyo tiempo real excede lo planificado: se acota a 15 min.
      crearExpedicion({
        id: 5,
        personajesIds: ['av-1'],
        estado: 'interrumpida',
        duracionPlanificadaMs: 15 * MINUTO_MS,
        duracionRealMs: 40 * MINUTO_MS,
        iniciadaEn: 6_000_000,
        finalizadaEn: 7_000_000,
        xpGanada: 15,
        monedasGanadas: 7,
        materialesGanados: 0,
        puntosVinculoGanados: 1,
      }),
      // Expedición activa (más reciente por iniciadaEn).
      crearExpedicion({
        id: 6,
        personajesIds: ['av-1'],
        estado: 'activa',
        duracionPlanificadaMs: 25 * MINUTO_MS,
        duracionRealMs: 5 * MINUTO_MS,
        iniciadaEn: 9_000_000,
        finalizadaEn: undefined,
        xpGanada: 999,
        monedasGanadas: 999,
        materialesGanados: 999,
        puntosVinculoGanados: 999,
      }),
      // Expedición ajena (cerrada) para comprobar porcentaje de participación.
      crearExpedicion({
        id: 7,
        personajesIds: ['av-2'],
        estado: 'completada',
        duracionPlanificadaMs: 30 * MINUTO_MS,
        iniciadaEn: 10_000_000,
        finalizadaEn: 11_000_000,
      }),
    ];

    const res = calcularEstadisticasPersonaje(
      personaje,
      crearContextoVacio({ expediciones }),
    );

    expect(res.totalExpediciones).toBe(6);
    expect(res.completadas).toBe(3);
    expect(res.interrumpidas).toBe(2);
    expect(res.activas).toBe(1);
    expect(res.tasaFinalizacionPorcentaje).toBe(60);

    const tiempoEsperadoMs = (20 + 10 + 60 + 45 + 15) * MINUTO_MS;
    expect(res.tiempoTotalMs).toBe(tiempoEsperadoMs);
    expect(res.duracionPromedioMs).toBe(Math.round(tiempoEsperadoMs / 5));
    expect(res.expedicionMasLargaMs).toBe(60 * MINUTO_MS);

    expect(res.xpGeneradaExpediciones).toBe(40 + 10 + 120 + 90 + 15);
    expect(res.monedasGeneradasExpediciones).toBe(20 + 5 + 60 + 45 + 7);
    expect(res.materialesGeneradosExpediciones).toBe(0 + 1 + 4 + 3 + 0);
    expect(res.vinculoGeneradoExpediciones).toBe(0 + 2 + 10 + 8 + 1);

    expect(res.ultimasExpediciones.map((e) => e.id)).toEqual([6, 5, 4, 3, 2]);
    expect(res.ultimaExpedicionEn).toBe(9_000_000);
    expect(res.expedicionEnCurso?.id).toBe(6);

    // 5 cerradas del personaje sobre 6 cerradas totales del jugador -> 83%.
    expect(res.metricasRol).toEqual({
      rol: 'aventurero',
      misionesCompletadasConXp: 0,
      porcentajeParticipacionExpediciones: 83,
    });
  });

  it('calcula métricas del rol guia con fechas locales y días activos únicos', () => {
    const guia = crearPersonaje({ id: 'guia-1', rol: 'guia' });
    const hoyLocal = new Date(2026, 4, 10, 14, 30).getTime();
    const hoyManana = new Date(2026, 4, 10, 8, 15).getTime();
    const ayerLocal = new Date(2026, 4, 9, 23, 50).getTime();

    const misiones: Mision[] = [
      {
        id: 1,
        fecha: '2026-05-08',
        titulo: 'Completada hoy tarde',
        prioridad: 'normal',
        dificultad: 'media',
        estado: 'completada',
        creadaEn: hoyManana,
        completadaEn: hoyLocal,
      },
      {
        id: 2,
        fecha: '2026-05-10',
        titulo: 'Completada hoy mañana',
        prioridad: 'del_dia',
        dificultad: 'alta',
        estado: 'completada',
        creadaEn: hoyManana,
        completadaEn: hoyManana,
      },
      {
        id: 3,
        fecha: '2026-05-09',
        titulo: 'Completada ayer',
        prioridad: 'normal',
        dificultad: 'baja',
        estado: 'completada',
        creadaEn: ayerLocal,
        completadaEn: ayerLocal,
      },
      {
        id: 4,
        fecha: '2026-05-07',
        titulo: 'Completada sin timestamp usa fecha',
        prioridad: 'normal',
        dificultad: 'baja',
        estado: 'completada',
        creadaEn: ayerLocal,
      },
      {
        id: 5,
        fecha: '2026-05-10',
        titulo: 'Pendiente no cuenta',
        prioridad: 'normal',
        dificultad: 'media',
        estado: 'pendiente',
        creadaEn: hoyManana,
      },
      {
        id: 6,
        fecha: '2026-05-10',
        titulo: 'Pospuesta no cuenta',
        prioridad: 'normal',
        dificultad: 'media',
        estado: 'pospuesta',
        creadaEn: hoyManana,
      },
    ];

    const res = calcularEstadisticasPersonaje(
      guia,
      crearContextoVacio({ misiones, fechaHoyISO: '2026-05-10' }),
    );

    expect(res.metricasRol).toEqual({
      rol: 'guia',
      misionesCompletadas: 4,
      misionesCompletadasHoy: 2,
      diasActivosMisiones: 3,
    });
  });

  it('calcula métricas del rol bibliotecaria', () => {
    const bibliotecaria = crearPersonaje({ id: 'bib-1', rol: 'bibliotecaria' });
    const libros: Libro[] = [
      {
        id: 1,
        titulo: 'Libro terminado 1',
        paginaActual: 200,
        estado: 'completado',
        iniciadoEn: 100,
        completadoEn: 200,
      },
      {
        id: 2,
        titulo: 'Libro en curso',
        paginaActual: 40,
        estado: 'leyendo',
        iniciadoEn: 150,
      },
      {
        id: 3,
        titulo: 'Libro terminado 2',
        paginaActual: 120,
        estado: 'completado',
        iniciadoEn: 300,
        completadoEn: 400,
      },
    ];
    const registrosLectura: RegistroLectura[] = [
      { id: 1, libroId: 1, fecha: '2026-05-01', minutos: 35, paginasLeidas: 25 },
      { id: 2, libroId: 2, fecha: '2026-05-02', minutos: 45, paginasLeidas: 30 },
      { id: 3, libroId: 3, fecha: '2026-05-03', minutos: -10, paginasLeidas: -5 },
    ];

    const res = calcularEstadisticasPersonaje(
      bibliotecaria,
      crearContextoVacio({ libros, registrosLectura }),
    );

    expect(res.metricasRol).toEqual({
      rol: 'bibliotecaria',
      sesionesLectura: 3,
      minutosTotalesLectura: 80,
      paginasLeidasTotales: 55,
      librosCompletados: 2,
    });
  });

  it('cuenta misionesCompletadasConXp para el rol aventurero', () => {
    const aventurero = crearPersonaje({ id: 'av-1', rol: 'aventurero' });
    const misiones: Mision[] = [
      {
        id: 1,
        fecha: '2026-05-10',
        titulo: 'M1',
        prioridad: 'normal',
        dificultad: 'baja',
        estado: 'completada',
        creadaEn: 1,
      },
      {
        id: 2,
        fecha: '2026-05-10',
        titulo: 'M2',
        prioridad: 'normal',
        dificultad: 'baja',
        estado: 'pendiente',
        creadaEn: 2,
      },
    ];
    const expediciones = [
      crearExpedicion({ id: 1, personajesIds: ['av-1'], estado: 'completada' }),
      crearExpedicion({ id: 2, personajesIds: ['av-2'], estado: 'interrumpida' }),
    ];

    const res = calcularEstadisticasPersonaje(
      aventurero,
      crearContextoVacio({ misiones, expediciones }),
    );

    expect(res.metricasRol).toEqual({
      rol: 'aventurero',
      misionesCompletadasConXp: 1,
      porcentajeParticipacionExpediciones: 50,
    });
  });
});
