import balance from '../content/balance.json';
import personajesContenido from '../content/personajes.json';
import type {
  EstadisticasCombate,
  Personaje,
  ProgresoCampana,
} from './tipos';

interface EntradaCatalogoPersonaje {
  id: string;
  nombre: string;
  rol: string;
  sprite: string;
  descripcion: string;
  estadisticasBase?: EstadisticasCombate;
}

const CATALOGO_PERSONAJES =
  personajesContenido as readonly EntradaCatalogoPersonaje[];

/** Definición estática de un enemigo en un nivel de campaña. */
export interface EnemigoCampana extends EstadisticasCombate {
  id: string;
  nombre: string;
  esJefe?: boolean;
}

/** Recompensa otorgada únicamente en la primera victoria de un nivel de campaña. */
export interface RecompensaCampana {
  monedas: number;
  materiales: number;
  puntosVinculo: number;
}

/** Nivel de campaña definido en `src/content/campana.json`. */
export interface NivelCampana {
  id: string;
  orden: number;
  nombre: string;
  descripcion: string;
  nivelRecomendado: number;
  esJefeFinal?: boolean;
  enemigos: EnemigoCampana[];
  recompensaPrimeraVictoria: RecompensaCampana;
}

/** Nivel de campaña enriquecido con el estado de desbloqueo e historial persistido. */
export interface NivelCampanaConEstado extends NivelCampana {
  desbloqueado: boolean;
  superado: boolean;
  intentos: number;
  primeraVictoriaEn?: number;
}

/** Estado instantáneo de un participante (aliado o enemigo) dentro de un combate. */
export interface CombatienteCombate {
  instanciaId: string;
  idBase: string;
  nombre: string;
  bando: 'aliado' | 'enemigo';
  esJefe?: boolean;
  hpMaximo: number;
  hpActual: number;
  atk: number;
  def: number;
  spd: number;
  critPct: number;
}

/** Registro paso a paso de un golpe ejecutado durante la simulación. */
export interface EventoCombate {
  ronda: number;
  turno: number;
  atacanteId: string;
  atacanteNombre: string;
  atacanteBando: 'aliado' | 'enemigo';
  objetivoId: string;
  objetivoNombre: string;
  objetivoBando: 'aliado' | 'enemigo';
  dano: number;
  esCritico: boolean;
  hpObjetivoRestante: number;
  hpObjetivoMaximo: number;
  objetivoDerrotado: boolean;
}

/** Resultado completo de la simulación automática por turnos. */
export interface ResultadoCombate {
  nivelId: string;
  victoria: boolean;
  motivoFin: 'enemigos_derrotados' | 'aliados_derrotados' | 'limite_turnos';
  rondas: number;
  turnosEjecutados: number;
  combatientesIniciales: CombatienteCombate[];
  combatientesFinales: CombatienteCombate[];
  eventos: EventoCombate[];
  resumenFinal: {
    aliadosVivos: number;
    aliadosTotales: number;
    enemigosVivos: number;
    enemigosTotales: number;
    danoTotalAliados: number;
    danoTotalEnemigos: number;
    criticosAliados: number;
    criticosEnemigos: number;
  };
}

function obtenerEstadisticasBaseCatalogo(
  personajeId: string,
): EstadisticasCombate | undefined {
  return CATALOGO_PERSONAJES.find((entrada) => entrada.id === personajeId)
    ?.estadisticasBase;
}

/**
 * Calcula las estadísticas efectivas de combate de un aventurero según su nivel actual
 * y la tabla de escalado configurada en `balance.json`.
 */
export function calcularEstadisticasAventurero(
  personaje: Pick<Personaje, 'id' | 'nivel'>,
  config = balance.combate,
): EstadisticasCombate {
  const base = obtenerEstadisticasBaseCatalogo(personaje.id);
  if (!base) {
    throw new Error(
      `El personaje "${personaje.id}" no tiene estadísticas base de combate.`,
    );
  }

  const nivelSeguro = Number.isFinite(personaje.nivel)
    ? Math.max(1, Math.floor(personaje.nivel))
    : 1;
  const nivelesExtra = nivelSeguro - 1;
  const esc = config.escaladoPorNivel;

  return {
    hp: base.hp + esc.hp * nivelesExtra,
    atk: base.atk + esc.atk * nivelesExtra,
    def: base.def + esc.def * nivelesExtra,
    spd: base.spd + esc.spd * nivelesExtra,
    critPct: Math.min(esc.critPctMaximo, base.critPct + esc.critPct * nivelesExtra),
  };
}

/**
 * Filtra estrictamente los personajes con `rol === 'aventurero'` que poseen
 * estadísticas base de combate configuradas en el catálogo.
 */
export function obtenerAventurerosCombatientes(
  personajes: Personaje[],
): Personaje[] {
  return personajes.filter(
    (pj) =>
      pj.rol === 'aventurero' &&
      obtenerEstadisticasBaseCatalogo(pj.id) !== undefined,
  );
}

/**
 * Ordena los niveles de campaña por `orden` y deriva su disponibilidad secuencial:
 * el primer nivel siempre está desbloqueado y cada nivel siguiente requiere superar el anterior.
 */
export function obtenerNivelesCampanaConEstado(
  niveles: NivelCampana[],
  progresos: ProgresoCampana[],
): NivelCampanaConEstado[] {
  const ordenados = [...niveles].sort((a, b) => a.orden - b.orden);
  const mapaProgreso = new Map(
    progresos.map((progreso) => [progreso.nivelId, progreso]),
  );

  return ordenados.map((nivel, indice) => {
    const progreso = mapaProgreso.get(nivel.id);
    const anterior = indice > 0 ? ordenados[indice - 1] : undefined;
    const desbloqueado =
      indice === 0 ||
      Boolean(anterior && mapaProgreso.get(anterior.id)?.superado);

    return {
      ...nivel,
      desbloqueado,
      superado: Boolean(progreso?.superado),
      intentos: progreso?.intentos ?? 0,
      primeraVictoriaEn: progreso?.primeraVictoriaEn,
    };
  });
}

function clonarCombatientes(
  lista: readonly CombatienteCombate[],
): CombatienteCombate[] {
  return lista.map((combatiente) => ({ ...combatiente }));
}

interface CombatienteInterno extends CombatienteCombate {
  ordenInicial: number;
}

/**
 * Simula un combate automático por turnos (ordenado por `SPD` con desempate estable)
 * sin otorgar experiencia ni mutar las entradas recibidas.
 */
export function simularCombateAutomatico(
  party: Personaje[],
  nivel: NivelCampana,
  opciones?: { rng?: () => number },
): ResultadoCombate {
  const config = balance.combate;
  if (party.length < 1 || party.length > config.maxParty) {
    throw new Error(
      `Seleccioná entre 1 y ${config.maxParty} aventureros para iniciar el combate.`,
    );
  }

  const idsVistos = new Set<string>();
  for (const pj of party) {
    if (idsVistos.has(pj.id)) {
      throw new Error(
        `No se puede repetir al personaje "${pj.nombre}" en el mismo equipo.`,
      );
    }
    idsVistos.add(pj.id);

    if (
      pj.rol !== 'aventurero' ||
      obtenerEstadisticasBaseCatalogo(pj.id) === undefined
    ) {
      throw new Error(
        `El personaje "${pj.nombre}" no está habilitado para combatir en campaña.`,
      );
    }
  }

  if (nivel.enemigos.length === 0) {
    throw new Error('El nivel de campaña no tiene enemigos configurados.');
  }

  const rng = opciones?.rng ?? Math.random;

  const aliados: CombatienteInterno[] = party.map((pj, indice) => {
    const stats = calcularEstadisticasAventurero(pj, config);
    return {
      instanciaId: `aliado-${pj.id}`,
      idBase: pj.id,
      nombre: pj.nombre,
      bando: 'aliado',
      hpMaximo: stats.hp,
      hpActual: stats.hp,
      atk: stats.atk,
      def: stats.def,
      spd: stats.spd,
      critPct: stats.critPct,
      ordenInicial: indice,
    };
  });

  const enemigos: CombatienteInterno[] = nivel.enemigos.map(
    (enemigo, indice) => ({
      instanciaId: `enemigo-${indice + 1}-${enemigo.id}`,
      idBase: enemigo.id,
      nombre: enemigo.nombre,
      bando: 'enemigo',
      esJefe: Boolean(enemigo.esJefe),
      hpMaximo: enemigo.hp,
      hpActual: enemigo.hp,
      atk: enemigo.atk,
      def: enemigo.def,
      spd: enemigo.spd,
      critPct: enemigo.critPct,
      ordenInicial: aliados.length + indice,
    }),
  );

  const combatientes: CombatienteInterno[] = [...aliados, ...enemigos];
  const combatientesIniciales = clonarCombatientes(combatientes);
  const eventos: EventoCombate[] = [];

  let rondas = 0;
  let turnosEjecutados = 0;
  let danoTotalAliados = 0;
  let danoTotalEnemigos = 0;
  let criticosAliados = 0;
  let criticosEnemigos = 0;

  while (turnosEjecutados < config.maxTurnos) {
    const aliadosVivos = combatientes.filter(
      (c) => c.bando === 'aliado' && c.hpActual > 0,
    );
    const enemigosVivos = combatientes.filter(
      (c) => c.bando === 'enemigo' && c.hpActual > 0,
    );
    if (aliadosVivos.length === 0 || enemigosVivos.length === 0) {
      break;
    }

    rondas += 1;
    const ordenRonda = combatientes
      .filter((c) => c.hpActual > 0)
      .sort((a, b) => b.spd - a.spd || a.ordenInicial - b.ordenInicial);

    for (const atacante of ordenRonda) {
      if (turnosEjecutados >= config.maxTurnos) {
        break;
      }
      if (atacante.hpActual <= 0) {
        continue;
      }

      const objetivo = combatientes.find(
        (c) => c.bando !== atacante.bando && c.hpActual > 0,
      );
      if (!objetivo) {
        break;
      }

      const danoBase = Math.max(
        config.danoMinimo,
        Math.round(atacante.atk - objetivo.def * 0.5),
      );
      const esCritico =
        atacante.critPct > 0 && rng() * 100 < atacante.critPct;
      const dano = esCritico
        ? Math.max(
            config.danoMinimo,
            Math.round(danoBase * config.multiplicadorCritico),
          )
        : danoBase;

      objetivo.hpActual = Math.max(0, objetivo.hpActual - dano);
      turnosEjecutados += 1;

      if (atacante.bando === 'aliado') {
        danoTotalAliados += dano;
        if (esCritico) {
          criticosAliados += 1;
        }
      } else {
        danoTotalEnemigos += dano;
        if (esCritico) {
          criticosEnemigos += 1;
        }
      }

      eventos.push({
        ronda: rondas,
        turno: turnosEjecutados,
        atacanteId: atacante.instanciaId,
        atacanteNombre: atacante.nombre,
        atacanteBando: atacante.bando,
        objetivoId: objetivo.instanciaId,
        objetivoNombre: objetivo.nombre,
        objetivoBando: objetivo.bando,
        dano,
        esCritico,
        hpObjetivoRestante: objetivo.hpActual,
        hpObjetivoMaximo: objetivo.hpMaximo,
        objetivoDerrotado: objetivo.hpActual === 0,
      });
    }
  }

  const aliadosVivosFinal = combatientes.filter(
    (c) => c.bando === 'aliado' && c.hpActual > 0,
  ).length;
  const enemigosVivosFinal = combatientes.filter(
    (c) => c.bando === 'enemigo' && c.hpActual > 0,
  ).length;

  let motivoFin: ResultadoCombate['motivoFin'];
  let victoria = false;
  if (enemigosVivosFinal === 0) {
    motivoFin = 'enemigos_derrotados';
    victoria = true;
  } else if (aliadosVivosFinal === 0) {
    motivoFin = 'aliados_derrotados';
  } else {
    motivoFin = 'limite_turnos';
  }

  return {
    nivelId: nivel.id,
    victoria,
    motivoFin,
    rondas,
    turnosEjecutados,
    combatientesIniciales,
    combatientesFinales: clonarCombatientes(combatientes),
    eventos,
    resumenFinal: {
      aliadosVivos: aliadosVivosFinal,
      aliadosTotales: aliados.length,
      enemigosVivos: enemigosVivosFinal,
      enemigosTotales: enemigos.length,
      danoTotalAliados,
      danoTotalEnemigos,
      criticosAliados,
      criticosEnemigos,
    },
  };
}
