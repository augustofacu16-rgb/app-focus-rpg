import { describe, expect, it } from 'vitest';
import type {
  Expedicion,
  Libro,
  Mision,
  Personaje,
  RegistroLectura,
} from '../../domain/tipos';
import {
  type EventoHistorial,
  ETIQUETAS_PERIODO,
  calcularResumenPeriodo,
  construirEventosHistorial,
  filtrarEventosHistorial,
  perteneceAPeriodo,
} from './eventosHistorial';

describe('eventosHistorial', () => {
  it('define las etiquetas de los cuatro períodos de filtrado', () => {
    expect(ETIQUETAS_PERIODO).toEqual({
      '7d': 'Últimos 7 días',
      '30d': 'Últimos 30 días',
      mes: 'Este mes',
      todo: 'Todo',
    });
  });

  it('resuelve nombres reales de participantes en expediciones y cae al ID cuando falta', () => {
    const personajes: Personaje[] = [
      {
        id: 'aventurera',
        nombre: 'Aventurera',
        rol: 'aventurero',
        nivel: 2,
        xp: 40,
        puntosVinculo: 10,
        nivelVinculo: 1,
      },
      {
        id: 'guia',
        nombre: 'Guía',
        rol: 'guia',
        nivel: 1,
        xp: 0,
        puntosVinculo: 25,
        nivelVinculo: 1,
      },
    ];

    const expediciones: Expedicion[] = [
      {
        id: 10,
        actividad: 'Estudiar TypeScript',
        personajesIds: ['aventurera', 'guia', 'desconocido'],
        duracionPlanificadaMs: 25 * 60_000,
        iniciadaEn: new Date(2026, 4, 15, 9, 0).getTime(),
        finalizadaEn: new Date(2026, 4, 15, 9, 25).getTime(),
        duracionRealMs: 25 * 60_000,
        estado: 'completada',
        xpGanada: 30,
        monedasGanadas: 12,
        materialesGanados: 2,
        puntosVinculoGanados: 5,
      },
    ];

    const eventos = construirEventosHistorial({
      misiones: [],
      expediciones,
      registrosLectura: [],
      libros: [],
      personajes,
    });

    expect(eventos).toHaveLength(1);
    expect(eventos[0]?.subtitulo).toBe(
      'Participantes: Aventurera, Guía, desconocido',
    );
  });

  it('mantiene compatibilidad si no se proporciona la lista de personajes', () => {
    const expediciones: Expedicion[] = [
      {
        id: 1,
        actividad: 'Leer documentación',
        personajesIds: ['guia'],
        duracionPlanificadaMs: 15 * 60_000,
        iniciadaEn: new Date(2026, 4, 15, 10, 0).getTime(),
        finalizadaEn: new Date(2026, 4, 15, 10, 15).getTime(),
        duracionRealMs: 15 * 60_000,
        estado: 'completada',
        xpGanada: 15,
        monedasGanadas: 5,
      },
    ];

    const eventos = construirEventosHistorial({
      misiones: [],
      expediciones,
      registrosLectura: [],
      libros: [],
    });

    expect(eventos[0]?.subtitulo).toBe('Participantes: guia');
  });

  it('evalúa correctamente perteneceAPeriodo para los cuatro períodos', () => {
    const hoyISO = '2026-05-15';

    // Últimos 7 días: [2026-05-09 .. 2026-05-15]
    expect(perteneceAPeriodo('2026-05-15', '7d', hoyISO)).toBe(true);
    expect(perteneceAPeriodo('2026-05-09', '7d', hoyISO)).toBe(true);
    expect(perteneceAPeriodo('2026-05-08', '7d', hoyISO)).toBe(false);
    expect(perteneceAPeriodo('2026-05-16', '7d', hoyISO)).toBe(false);

    // Últimos 30 días: [2026-04-16 .. 2026-05-15]
    expect(perteneceAPeriodo('2026-04-16', '30d', hoyISO)).toBe(true);
    expect(perteneceAPeriodo('2026-04-15', '30d', hoyISO)).toBe(false);
    expect(perteneceAPeriodo('2026-05-16', '30d', hoyISO)).toBe(false);

    // Este mes: 2026-05
    expect(perteneceAPeriodo('2026-05-01', 'mes', hoyISO)).toBe(true);
    expect(perteneceAPeriodo('2026-05-31', 'mes', hoyISO)).toBe(true);
    expect(perteneceAPeriodo('2026-04-30', 'mes', hoyISO)).toBe(false);
    expect(perteneceAPeriodo('2025-05-15', 'mes', hoyISO)).toBe(false);

    // Todo
    expect(perteneceAPeriodo('2020-01-01', 'todo', hoyISO)).toBe(true);
    expect(perteneceAPeriodo('2026-12-31', 'todo', hoyISO)).toBe(true);
  });

  it('filtra por tipo, período, soloConReflexion y búsqueda insensible a mayúsculas dentro de la reflexión', () => {
    const misiones: Mision[] = [
      {
        id: 1,
        titulo: 'Ordenar escritorio',
        prioridad: 'normal',
        dificultad: 'baja',
        estado: 'completada',
        fecha: '2026-05-14',
        creadaEn: 100,
        completadaEn: new Date(2026, 4, 14, 12, 0).getTime(),
      },
    ];
    const libros: Libro[] = [
      {
        id: 5,
        titulo: 'El nombre del viento',
        estado: 'leyendo',
        paginaActual: 120,
        iniciadoEn: 10,
      },
    ];
    const registrosLectura: RegistroLectura[] = [
      {
        id: 1,
        libroId: 5,
        fecha: '2026-05-13',
        minutos: 30,
        paginasLeidas: 25,
        reflexion: 'La escena de la Posada me dejó pensando en la calma.',
        creadoEn: 200,
      },
      {
        id: 2,
        libroId: 5,
        fecha: '2026-04-20',
        minutos: 20,
        paginasLeidas: 15,
        reflexion: '   ',
        creadoEn: 150,
      },
      {
        id: 3,
        libroId: 5,
        fecha: '2026-04-01',
        minutos: 45,
        paginasLeidas: 40,
        reflexion: 'Una nota antigua sobre música y silencio.',
        creadoEn: 50,
      },
    ];

    const eventos = construirEventosHistorial({
      misiones,
      expediciones: [],
      registrosLectura,
      libros,
    });

    // Filtro solo con reflexión ignora textos vacíos o solo espacios.
    const soloReflexiones = filtrarEventosHistorial(eventos, {
      tipo: 'todas',
      periodo: 'todo',
      soloConReflexion: true,
      busqueda: '',
      hoyISO: '2026-05-15',
    });
    expect(soloReflexiones.map((e) => e.id)).toEqual(['lectura-1', 'lectura-3']);

    // Búsqueda dentro de la reflexión insensible a mayúsculas.
    const porReflexion = filtrarEventosHistorial(eventos, {
      tipo: 'lecturas',
      periodo: '7d',
      soloConReflexion: false,
      busqueda: 'POSADA',
      hoyISO: '2026-05-15',
    });
    expect(porReflexion.map((e) => e.id)).toEqual(['lectura-1']);

    // Búsqueda fuera del período no devuelve la nota antigua.
    const fueraDePeriodo = filtrarEventosHistorial(eventos, {
      tipo: 'lecturas',
      periodo: '30d',
      soloConReflexion: true,
      busqueda: 'música',
      hoyISO: '2026-05-15',
    });
    expect(fueraDePeriodo).toHaveLength(0);

    // Filtro por tipo misiones.
    const soloMisiones = filtrarEventosHistorial(eventos, {
      tipo: 'misiones',
      periodo: 'mes',
      soloConReflexion: false,
      busqueda: '',
      hoyISO: '2026-05-15',
    });
    expect(soloMisiones.map((e) => e.id)).toEqual(['mision-1']);
  });

  it('calcula correctamente el resumen agregado del período', () => {
    const eventos: EventoHistorial[] = [
      {
        id: 'm1',
        tipo: 'mision',
        etiquetaTipo: 'Misión',
        tonoTipo: 'acento',
        fechaISO: '2026-05-15',
        ordenTiempo: 1,
        titulo: 'Misión 1',
        estadoEtiqueta: 'Completa',
        recompensas: [],
      },
      {
        id: 'm2',
        tipo: 'mision',
        etiquetaTipo: 'Misión',
        tonoTipo: 'acento',
        fechaISO: '2026-05-14',
        ordenTiempo: 2,
        titulo: 'Misión 2',
        estadoEtiqueta: 'Completa',
        recompensas: [],
      },
      {
        id: 'e1',
        tipo: 'expedicion',
        etiquetaTipo: 'Expedición',
        tonoTipo: 'xp',
        fechaISO: '2026-05-15',
        ordenTiempo: 3,
        titulo: 'Foco 1',
        duracionMin: 50,
        estadoEtiqueta: 'Completa',
        recompensas: [],
      },
      {
        id: 'e2',
        tipo: 'expedicion',
        etiquetaTipo: 'Expedición',
        tonoTipo: 'xp',
        fechaISO: '2026-05-12',
        ordenTiempo: 4,
        titulo: 'Foco 2',
        duracionMin: 25,
        estadoEtiqueta: 'Interrumpida (proporcional)',
        recompensas: [],
      },
      {
        id: 'l1',
        tipo: 'lectura',
        etiquetaTipo: 'Lectura',
        tonoTipo: 'restauracion',
        fechaISO: '2026-05-15',
        ordenTiempo: 5,
        titulo: 'Libro A',
        duracionMin: 40,
        estadoEtiqueta: 'Registrada',
        recompensas: [],
      },
    ];

    expect(calcularResumenPeriodo(eventos)).toEqual({
      minutosTotales: 115,
      minutosExpediciones: 75,
      minutosLectura: 40,
      misionesCompletadas: 2,
      sesionesLectura: 1,
      expedicionesCerradas: 2,
    });
  });
});
