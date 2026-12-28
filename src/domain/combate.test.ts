import { describe, expect, it } from 'vitest';
import balance from '../content/balance.json';
import campanaCatalogo from '../content/campana.json';
import {
  type NivelCampana,
  calcularEstadisticasAventurero,
  obtenerAventurerosCombatientes,
  obtenerNivelesCampanaConEstado,
  simularCombateAutomatico,
} from './combate';
import type { Personaje, ProgresoCampana } from './tipos';

const NIVELES_CAMPANA = campanaCatalogo as NivelCampana[];

function crearPersonajePrueba(
  id: string,
  rol: Personaje['rol'],
  nivel = 1,
): Personaje {
  return {
    id,
    nombre: id === 'aventurera' ? 'Aventurera' : id,
    rol,
    nivel,
    xp: 0,
    puntosVinculo: 0,
    nivelVinculo: 0,
  };
}

describe('sistema de combate automático y campaña', () => {
  it('escala estadísticas por nivel y aplica el tope critPctMaximo', () => {
    const lv1 = calcularEstadisticasAventurero({ id: 'aventurera', nivel: 1 });
    expect(lv1).toEqual({
      hp: 110,
      atk: 20,
      def: 8,
      spd: 12,
      critPct: 12,
    });

    const lv5 = calcularEstadisticasAventurero({ id: 'aventurera', nivel: 5 });
    expect(lv5).toEqual({
      hp: 110 + 18 * 4,
      atk: 20 + 4 * 4,
      def: 8 + 2 * 4,
      spd: 12 + 1 * 4,
      critPct: 12 + 1 * 4,
    });

    const lv100 = calcularEstadisticasAventurero({
      id: 'aventurera',
      nivel: 100,
    });
    expect(lv100.critPct).toBe(balance.combate.escaladoPorNivel.critPctMaximo);

    expect(() =>
      calcularEstadisticasAventurero({ id: 'guia', nivel: 1 }),
    ).toThrow(/estadísticas base/i);
  });

  it('filtra estrictamente rol === "aventurero" con estadísticas de combate', () => {
    const guia = crearPersonajePrueba('guia', 'guia', 5);
    const bibliotecaria = crearPersonajePrueba('bibliotecaria', 'bibliotecaria', 5);
    const aventurera = crearPersonajePrueba('aventurera', 'aventurero', 2);
    const sinStats = crearPersonajePrueba('aventurero-sin-catalogo', 'aventurero', 1);

    const combatientes = obtenerAventurerosCombatientes([
      guia,
      bibliotecaria,
      aventurera,
      sinStats,
    ]);

    expect(combatientes).toEqual([aventurera]);
  });

  it('calcula desbloqueo secuencial de los niveles de campaña', () => {
    const inicial = obtenerNivelesCampanaConEstado(NIVELES_CAMPANA, []);
    expect(inicial).toHaveLength(5);
    expect(inicial.map((n) => n.id)).toEqual([
      'nivel-1',
      'nivel-2',
      'nivel-3',
      'nivel-4',
      'nivel-5',
    ]);
    expect(inicial[0].desbloqueado).toBe(true);
    expect(inicial[1].desbloqueado).toBe(false);
    expect(inicial[4].esJefeFinal).toBe(true);

    const progresos: ProgresoCampana[] = [
      {
        nivelId: 'nivel-1',
        superado: true,
        primeraVictoriaEn: 1_700_000_000_000,
        intentos: 2,
      },
      {
        nivelId: 'nivel-2',
        superado: false,
        intentos: 1,
      },
    ];

    const conAvance = obtenerNivelesCampanaConEstado(
      [...NIVELES_CAMPANA].reverse(),
      progresos,
    );
    expect(conAvance[0].superado).toBe(true);
    expect(conAvance[0].intentos).toBe(2);
    expect(conAvance[1].desbloqueado).toBe(true);
    expect(conAvance[1].superado).toBe(false);
    expect(conAvance[1].intentos).toBe(1);
    expect(conAvance[2].desbloqueado).toBe(false);
  });

  it('ordena turnos por SPD con desempate estable y ejecuta críticos deterministas con rng', () => {
    const aventurera = crearPersonajePrueba('aventurera', 'aventurero', 1); // spd 12
    const nivelEmpate: NivelCampana = {
      id: 'prueba-spd',
      orden: 1,
      nombre: 'Prueba velocidad',
      descripcion: 'Nivel de prueba',
      nivelRecomendado: 1,
      enemigos: [
        {
          id: 'lento',
          nombre: 'Orco lento',
          hp: 50,
          atk: 10,
          def: 4,
          spd: 8,
          critPct: 0,
        },
        {
          id: 'veloz',
          nombre: 'Orco veloz',
          hp: 50,
          atk: 10,
          def: 4,
          spd: 15,
          critPct: 0,
        },
        {
          id: 'empate',
          nombre: 'Orco parejo',
          hp: 50,
          atk: 10,
          def: 4,
          spd: 12,
          critPct: 0,
        },
      ],
      recompensaPrimeraVictoria: {
        monedas: 10,
        materiales: 2,
        puntosVinculo: 5,
      },
    };

    // rng = 0 -> todo personaje con critPct > 0 acierta golpe crítico
    const conCritico = simularCombateAutomatico([aventurera], nivelEmpate, {
      rng: () => 0,
    });

    // Orden en ronda 1: veloz (15) -> aventurera (12, ordenInicial 0) -> empate (12, ordenInicial 3) -> lento (8)
    const ronda1 = conCritico.eventos.filter((e) => e.ronda === 1);
    expect(ronda1.map((e) => e.atacanteNombre)).toEqual([
      'Orco veloz',
      'Aventurera',
      'Orco parejo',
      'Orco lento',
    ]);

    const ataqueAventurera = ronda1[1];
    expect(ataqueAventurera.esCritico).toBe(true);
    // Daño base = 20 - 4 * 0.5 = 18; crítico 1.5x = 27
    expect(ataqueAventurera.dano).toBe(27);
    expect(ataqueAventurera.hpObjetivoRestante).toBe(23);

    // Con rng = 0.99 no hay críticos
    const sinCritico = simularCombateAutomatico([aventurera], nivelEmpate, {
      rng: () => 0.99,
    });
    const ataqueNormal = sinCritico.eventos[1];
    expect(ataqueNormal.esCritico).toBe(false);
    expect(ataqueNormal.dano).toBe(18);
  });

  it('gana aventurera Lv 1 en nivel-1 y pierde en nivel-5', () => {
    const aventureraLv1 = crearPersonajePrueba('aventurera', 'aventurero', 1);

    const resultadoNivel1 = simularCombateAutomatico(
      [aventureraLv1],
      NIVELES_CAMPANA[0],
      { rng: () => 0.99 },
    );
    expect(resultadoNivel1.victoria).toBe(true);
    expect(resultadoNivel1.motivoFin).toBe('enemigos_derrotados');
    expect(resultadoNivel1.resumenFinal.aliadosVivos).toBe(1);
    expect(resultadoNivel1.resumenFinal.enemigosVivos).toBe(0);
    expect(resultadoNivel1.combatientesIniciales[0].hpActual).toBe(110);

    const resultadoNivel5 = simularCombateAutomatico(
      [aventureraLv1],
      NIVELES_CAMPANA[4],
      { rng: () => 0.99 },
    );
    expect(resultadoNivel5.victoria).toBe(false);
    expect(resultadoNivel5.motivoFin).toBe('aliados_derrotados');
    expect(resultadoNivel5.resumenFinal.aliadosVivos).toBe(0);
    expect(resultadoNivel5.resumenFinal.enemigosVivos).toBe(1);
  });

  it('corta la simulación al alcanzar maxTurnos', () => {
    const aventurera = crearPersonajePrueba('aventurera', 'aventurero', 1);
    const nivelInterminable: NivelCampana = {
      id: 'resistencia-infinita',
      orden: 99,
      nombre: 'Muro impenetrable',
      descripcion: 'Prueba de límite de turnos',
      nivelRecomendado: 99,
      enemigos: [
        {
          id: 'golem',
          nombre: 'Gólem de piedra',
          hp: 5000,
          atk: 1,
          def: 200,
          spd: 5,
          critPct: 0,
        },
      ],
      recompensaPrimeraVictoria: {
        monedas: 0,
        materiales: 0,
        puntosVinculo: 0,
      },
    };

    const resultado = simularCombateAutomatico([aventurera], nivelInterminable, {
      rng: () => 0.99,
    });
    expect(resultado.victoria).toBe(false);
    expect(resultado.motivoFin).toBe('limite_turnos');
    expect(resultado.turnosEjecutados).toBe(balance.combate.maxTurnos);
    expect(resultado.eventos).toHaveLength(balance.combate.maxTurnos);
  });

  it('rechaza ciudadanos o equipos inválidos en simulación', () => {
    const guia = crearPersonajePrueba('guia', 'guia', 3);
    expect(() =>
      simularCombateAutomatico([guia], NIVELES_CAMPANA[0]),
    ).toThrow(/no está habilitado/i);

    expect(() =>
      simularCombateAutomatico([], NIVELES_CAMPANA[0]),
    ).toThrow(/entre 1 y 5/i);
  });
});
