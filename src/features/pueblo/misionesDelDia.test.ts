import { describe, expect, it } from 'vitest';
import type { Mision } from '../../domain/tipos';
import { obtenerMisionesDelDia } from './misionesDelDia';

function crearMision(parcial: Partial<Mision> & { id: number }): Mision {
  return {
    fecha: '2026-12-24',
    titulo: `Misión ${parcial.id}`,
    prioridad: 'normal',
    dificultad: 'media',
    estado: 'pendiente',
    creadaEn: 1_000 + parcial.id,
    ...parcial,
  };
}

describe('obtenerMisionesDelDia', () => {
  const HOY = '2026-12-24';

  it('devuelve estructura vacía cuando no hay misiones', () => {
    expect(obtenerMisionesDelDia([], HOY)).toEqual({
      misiones: [],
      pendientes: 0,
      completadas: 0,
      pospuestas: 0,
    });
  });

  it('incluye pendientes de hoy y vencidas, y excluye pendientes futuras', () => {
    const misiones: Mision[] = [
      crearMision({ id: 1, fecha: '2026-12-24', estado: 'pendiente' }),
      crearMision({ id: 2, fecha: '2026-12-22', estado: 'pendiente' }),
      crearMision({ id: 3, fecha: '2026-12-25', estado: 'pendiente' }),
    ];

    const resumen = obtenerMisionesDelDia(misiones, HOY);

    expect(resumen.misiones.map((m) => m.id)).toEqual([2, 1]);
    expect(resumen.pendientes).toBe(2);
    expect(resumen.completadas).toBe(0);
    expect(resumen.pospuestas).toBe(0);
  });

  it('incluye completadas de hoy y excluye completadas de días previos', () => {
    const cierreHoy = new Date(2026, 11, 24, 15, 30, 0).getTime();
    const cierreAyer = new Date(2026, 11, 23, 18, 0, 0).getTime();

    const misiones: Mision[] = [
      crearMision({
        id: 1,
        fecha: '2026-12-24',
        estado: 'completada',
        completadaEn: cierreHoy,
      }),
      crearMision({
        id: 2,
        fecha: '2026-12-23',
        estado: 'completada',
        completadaEn: cierreAyer,
      }),
      crearMision({
        id: 3,
        fecha: '2026-12-22',
        estado: 'completada',
      }),
    ];

    const resumen = obtenerMisionesDelDia(misiones, HOY);

    expect(resumen.misiones.map((m) => m.id)).toEqual([1]);
    expect(resumen.completadas).toBe(1);
  });

  it('incluye una misión completada hoy aunque su fecha asignada sea de un día previo', () => {
    const cierreHoy = new Date(2026, 11, 24, 9, 15, 0).getTime();

    const misiones: Mision[] = [
      crearMision({
        id: 10,
        fecha: '2026-12-21',
        estado: 'completada',
        completadaEn: cierreHoy,
      }),
    ];

    const resumen = obtenerMisionesDelDia(misiones, HOY);

    expect(resumen.misiones.map((m) => m.id)).toEqual([10]);
    expect(resumen.completadas).toBe(1);
  });

  it('incluye todas las misiones pospuestas vigentes', () => {
    const misiones: Mision[] = [
      crearMision({ id: 1, fecha: '2026-12-25', estado: 'pospuesta' }),
      crearMision({ id: 2, fecha: '2026-12-24', estado: 'pospuesta' }),
      crearMision({ id: 3, fecha: '2026-12-23', estado: 'pospuesta' }),
    ];

    const resumen = obtenerMisionesDelDia(misiones, HOY);

    expect(resumen.misiones.map((m) => m.id)).toEqual([3, 2, 1]);
    expect(resumen.pospuestas).toBe(3);
  });

  it('ordena por estado, prioridad del_dia, fecha ascendente y creadaEn descendente sin mutar entrada', () => {
    const cierreHoy = new Date(2026, 11, 24, 11, 0, 0).getTime();

    const entrada: Mision[] = [
      crearMision({
        id: 1,
        estado: 'completada',
        prioridad: 'del_dia',
        fecha: '2026-12-24',
        creadaEn: 500,
        completadaEn: cierreHoy,
      }),
      crearMision({
        id: 2,
        estado: 'pospuesta',
        prioridad: 'normal',
        fecha: '2026-12-25',
        creadaEn: 100,
      }),
      crearMision({
        id: 3,
        estado: 'pendiente',
        prioridad: 'normal',
        fecha: '2026-12-24',
        creadaEn: 200,
      }),
      crearMision({
        id: 4,
        estado: 'pendiente',
        prioridad: 'normal',
        fecha: '2026-12-24',
        creadaEn: 400,
      }),
      crearMision({
        id: 5,
        estado: 'pendiente',
        prioridad: 'del_dia',
        fecha: '2026-12-24',
        creadaEn: 150,
      }),
      crearMision({
        id: 6,
        estado: 'pendiente',
        prioridad: 'del_dia',
        fecha: '2026-12-23',
        creadaEn: 100,
      }),
      crearMision({
        id: 7,
        estado: 'pospuesta',
        prioridad: 'del_dia',
        fecha: '2026-12-25',
        creadaEn: 50,
      }),
      crearMision({
        id: 8,
        estado: 'pendiente',
        prioridad: 'del_dia',
        fecha: '2026-12-26',
        creadaEn: 999,
      }),
    ];

    const idsOriginales = entrada.map((m) => m.id);
    const resumen = obtenerMisionesDelDia(entrada, HOY);

    expect(entrada.map((m) => m.id)).toEqual(idsOriginales);
    expect(resumen.misiones.map((m) => m.id)).toEqual([6, 5, 4, 3, 7, 2, 1]);
    expect(resumen.pendientes).toBe(4);
    expect(resumen.pospuestas).toBe(2);
    expect(resumen.completadas).toBe(1);
  });
});
