import { describe, expect, it } from 'vitest';
import { calcularRecompensaMision } from '../../domain/recompensas';
import { LIMITES_TEXTO } from '../../domain/validacion';
import {
  agregarObjetivoBorrador,
  alternarPrioridadBorrador,
  type BorradorMisionPlanificacion,
  calcularResumenRecompensasLote,
  cambiarDificultadBorrador,
  eliminarObjetivoBorrador,
} from './logicaPlanificacion';

describe('asistentePlanificacion', () => {
  it('agrega un objetivo válido normalizando espacios y usando valores por defecto', () => {
    const inicial: BorradorMisionPlanificacion[] = [];
    const resultado = agregarObjetivoBorrador(
      inicial,
      '   Repasar apuntes de análisis   ',
      'obj-1',
    );

    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.lista).toEqual([
        {
          idLocal: 'obj-1',
          titulo: 'Repasar apuntes de análisis',
          prioridad: 'normal',
          dificultad: 'media',
        },
      ]);
    }
    expect(inicial).toEqual([]);
  });

  it('rechaza títulos vacíos o solo con espacios', () => {
    const resVacio = agregarObjetivoBorrador([], '', 'obj-1');
    const resEspacios = agregarObjetivoBorrador([], '   \t  ', 'obj-2');

    expect(resVacio.ok).toBe(false);
    expect(resEspacios.ok).toBe(false);
    if (!resVacio.ok) {
      expect(resVacio.error.length).toBeGreaterThan(0);
    }
    if (!resEspacios.ok) {
      expect(resEspacios.error.length).toBeGreaterThan(0);
    }
  });

  it('rechaza títulos con caracteres de control ASCII', () => {
    const resultado = agregarObjetivoBorrador([], 'Estudiar\x07matemática', 'obj-1');

    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.error).toContain('caracteres de control');
    }
  });

  it('rechaza títulos que superan el límite máximo permitido', () => {
    const tituloLargo = 'a'.repeat(LIMITES_TEXTO.tituloMision + 1);
    const resultado = agregarObjetivoBorrador([], tituloLargo, 'obj-1');

    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.error).toContain(String(LIMITES_TEXTO.tituloMision));
    }
  });

  it('elimina un objetivo por idLocal sin mutar la lista original', () => {
    const inicial: BorradorMisionPlanificacion[] = [
      { idLocal: 'obj-1', titulo: 'Uno', prioridad: 'normal', dificultad: 'media' },
      { idLocal: 'obj-2', titulo: 'Dos', prioridad: 'del_dia', dificultad: 'alta' },
    ];

    const resultado = eliminarObjetivoBorrador(inicial, 'obj-1');

    expect(resultado).toEqual([
      { idLocal: 'obj-2', titulo: 'Dos', prioridad: 'del_dia', dificultad: 'alta' },
    ]);
    expect(inicial).toHaveLength(2);
    expect(eliminarObjetivoBorrador(inicial, 'inexistente')).toHaveLength(2);
  });

  it('alterna la prioridad entre normal y del_dia sin mutar la entrada', () => {
    const inicial: BorradorMisionPlanificacion[] = [
      { idLocal: 'obj-1', titulo: 'Uno', prioridad: 'normal', dificultad: 'media' },
      { idLocal: 'obj-2', titulo: 'Dos', prioridad: 'normal', dificultad: 'baja' },
    ];

    const marcada = alternarPrioridadBorrador(inicial, 'obj-1');
    expect(marcada[0].prioridad).toBe('del_dia');
    expect(marcada[1].prioridad).toBe('normal');
    expect(inicial[0].prioridad).toBe('normal');

    const desmarcada = alternarPrioridadBorrador(marcada, 'obj-1');
    expect(desmarcada[0].prioridad).toBe('normal');
  });

  it('cambia la dificultad de un objetivo específico sin mutar los demás', () => {
    const inicial: BorradorMisionPlanificacion[] = [
      { idLocal: 'obj-1', titulo: 'Uno', prioridad: 'normal', dificultad: 'media' },
      { idLocal: 'obj-2', titulo: 'Dos', prioridad: 'del_dia', dificultad: 'media' },
    ];

    const actualizada = cambiarDificultadBorrador(inicial, 'obj-2', 'alta');

    expect(actualizada[0].dificultad).toBe('media');
    expect(actualizada[1].dificultad).toBe('alta');
    expect(inicial[1].dificultad).toBe('media');
  });

  it('calcula el resumen de recompensas en cero para una lista vacía', () => {
    expect(calcularResumenRecompensasLote([])).toEqual({
      cantidad: 0,
      xpTotal: 0,
      monedasTotal: 0,
      vinculoGuiaTotal: 0,
    });
  });

  it('suma correctamente las recompensas de un lote con distintas prioridades y dificultades', () => {
    const lista: BorradorMisionPlanificacion[] = [
      { idLocal: 'obj-1', titulo: 'A', prioridad: 'normal', dificultad: 'baja' },
      { idLocal: 'obj-2', titulo: 'B', prioridad: 'del_dia', dificultad: 'media' },
      { idLocal: 'obj-3', titulo: 'C', prioridad: 'del_dia', dificultad: 'alta' },
    ];

    const esperado = lista.reduce(
      (acum, item) => {
        const r = calcularRecompensaMision(item.dificultad, item.prioridad);
        return {
          cantidad: acum.cantidad + 1,
          xpTotal: acum.xpTotal + r.xp,
          monedasTotal: acum.monedasTotal + r.monedas,
          vinculoGuiaTotal: acum.vinculoGuiaTotal + r.puntosVinculoGuia,
        };
      },
      { cantidad: 0, xpTotal: 0, monedasTotal: 0, vinculoGuiaTotal: 0 },
    );

    expect(calcularResumenRecompensasLote(lista)).toEqual(esperado);
  });
});
