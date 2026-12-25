import {
  formatearFechaDDMMAAAA,
  obtenerFechaLocalISO,
  sumarDiasFechaISO,
} from '../../domain/fechas';
import { calcularRecompensaMision } from '../../domain/recompensas';
import type {
  Expedicion,
  Libro,
  Mision,
  Personaje,
  RegistroLectura,
} from '../../domain/tipos';

export type TipoFiltroHistorial =
  | 'todas'
  | 'misiones'
  | 'expediciones'
  | 'lecturas';

export type PeriodoFiltroHistorial = '7d' | '30d' | 'mes' | 'todo';

export const ETIQUETAS_PERIODO: Record<PeriodoFiltroHistorial, string> = {
  '7d': 'Últimos 7 días',
  '30d': 'Últimos 30 días',
  mes: 'Este mes',
  todo: 'Todo',
};

export type TipoEventoHistorial = 'mision' | 'expedicion' | 'lectura';

/** Resumen numérico agregado de los eventos incluidos en un período. */
export interface ResumenPeriodoHistorial {
  minutosTotales: number;
  minutosExpediciones: number;
  minutosLectura: number;
  misionesCompletadas: number;
  sesionesLectura: number;
  expedicionesCerradas: number;
}

/** Opciones de filtrado para la línea de tiempo unificada del historial. */
export interface OpcionesFiltroHistorial {
  tipo: TipoFiltroHistorial;
  periodo: PeriodoFiltroHistorial;
  soloConReflexion: boolean;
  busqueda: string;
  hoyISO: string;
}

/** Evento normalizado para la línea de tiempo unificada del historial. */
export interface EventoHistorial {
  id: string;
  tipo: TipoEventoHistorial;
  etiquetaTipo: string;
  tonoTipo: 'acento' | 'xp' | 'restauracion';
  fechaISO: string;
  ordenTiempo: number;
  titulo: string;
  subtitulo?: string;
  duracionMin?: number;
  estadoEtiqueta: string;
  recompensas: string[];
  reflexion?: string;
}

/** Recolecta las fechas locales activas para el cálculo de racha flexible (RN-02). */
export function recolectarFechasActivasHistorial(
  misiones: Mision[],
  expediciones: Expedicion[],
  registrosLectura: RegistroLectura[],
): string[] {
  const fechas: string[] = [];

  for (const mision of misiones) {
    if (mision.estado === 'completada') {
      const fecha = mision.completadaEn
        ? obtenerFechaLocalISO(new Date(mision.completadaEn))
        : mision.fecha;
      fechas.push(fecha);
    }
  }

  for (const expedicion of expediciones) {
    if (
      (expedicion.estado === 'completada' ||
        expedicion.estado === 'interrumpida') &&
      expedicion.xpGanada > 0
    ) {
      fechas.push(
        obtenerFechaLocalISO(
          new Date(expedicion.finalizadaEn ?? expedicion.iniciadaEn),
        ),
      );
    }
  }

  for (const registro of registrosLectura) {
    fechas.push(registro.fecha);
  }

  return fechas;
}

/** Obtiene los minutos acreditables de una expedición cerrada. */
export function obtenerMinutosExpedicionCerrada(expedicion: Expedicion): number {
  const msBase =
    expedicion.estado === 'interrumpida'
      ? Math.min(
          Math.max(0, expedicion.duracionRealMs),
          Math.max(0, expedicion.duracionPlanificadaMs),
        )
      : Math.max(0, expedicion.duracionPlanificadaMs);
  return Math.floor(msBase / 60_000);
}

/** Construye y ordena (más reciente primero) la línea de tiempo unificada. */
export function construirEventosHistorial(params: {
  misiones: Mision[];
  expediciones: Expedicion[];
  registrosLectura: RegistroLectura[];
  libros: Libro[];
  personajes?: Personaje[];
}): EventoHistorial[] {
  const librosPorId = new Map<number, Libro>();
  for (const libro of params.libros) {
    if (libro.id !== undefined) {
      librosPorId.set(libro.id, libro);
    }
  }

  const nombresPersonajesPorId = new Map<string, string>();
  for (const personaje of params.personajes ?? []) {
    nombresPersonajesPorId.set(personaje.id, personaje.nombre);
  }

  const eventos: EventoHistorial[] = [];

  for (const mision of params.misiones) {
    if (mision.estado !== 'completada') {
      continue;
    }
    const fechaISO = mision.completadaEn
      ? obtenerFechaLocalISO(new Date(mision.completadaEn))
      : mision.fecha;
    const recompensa = calcularRecompensaMision(
      mision.dificultad,
      mision.prioridad,
    );

    eventos.push({
      id: `mision-${mision.id ?? mision.creadaEn}`,
      tipo: 'mision',
      etiquetaTipo: 'Misión',
      tonoTipo: 'acento',
      fechaISO,
      ordenTiempo: mision.completadaEn ?? mision.creadaEn,
      titulo: mision.titulo,
      subtitulo:
        mision.prioridad === 'del_dia'
          ? `Prioridad del día · Dificultad ${mision.dificultad}`
          : `Dificultad ${mision.dificultad}`,
      estadoEtiqueta: 'Completa',
      recompensas: [
        `+${recompensa.xp} XP`,
        `+${recompensa.monedas} monedas`,
        `+${recompensa.puntosVinculoGuia} vínculo Guía`,
      ],
    });
  }

  for (const expedicion of params.expediciones) {
    if (expedicion.estado === 'activa') {
      continue;
    }
    const referenciaMs = expedicion.finalizadaEn ?? expedicion.iniciadaEn;
    const fechaISO = obtenerFechaLocalISO(new Date(referenciaMs));
    const duracionMin = obtenerMinutosExpedicionCerrada(expedicion);
    const recompensas: string[] = [];

    if (expedicion.xpGanada > 0) {
      recompensas.push(`+${expedicion.xpGanada} XP`);
    }
    if (expedicion.monedasGanadas > 0) {
      recompensas.push(`+${expedicion.monedasGanadas} monedas`);
    }
    if ((expedicion.materialesGanados ?? 0) > 0) {
      recompensas.push(`+${expedicion.materialesGanados} materiales`);
    }
    if ((expedicion.puntosVinculoGanados ?? 0) > 0) {
      recompensas.push(`+${expedicion.puntosVinculoGanados} vínculo`);
    }

    const participantes = expedicion.personajesIds.map(
      (id) => nombresPersonajesPorId.get(id) ?? id,
    );

    eventos.push({
      id: `expedicion-${expedicion.id ?? expedicion.iniciadaEn}`,
      tipo: 'expedicion',
      etiquetaTipo: 'Expedición',
      tonoTipo: 'xp',
      fechaISO,
      ordenTiempo: referenciaMs,
      titulo: expedicion.actividad,
      subtitulo:
        participantes.length > 0
          ? `Participantes: ${participantes.join(', ')}`
          : undefined,
      duracionMin,
      estadoEtiqueta:
        expedicion.estado === 'completada'
          ? 'Completa'
          : 'Interrumpida (proporcional)',
      recompensas,
    });
  }

  for (const registro of params.registrosLectura) {
    const libro = librosPorId.get(registro.libroId);
    const nombreLibro = libro?.titulo ?? 'Libro eliminado';
    const detalles: string[] = [];
    if (registro.paginasLeidas > 0) {
      detalles.push(
        `${registro.paginasLeidas} ${registro.paginasLeidas === 1 ? 'página' : 'páginas'}`,
      );
    }
    if (registro.capitulo) {
      detalles.push(`Cap.: ${registro.capitulo}`);
    }
    const vinculoEstimado = Math.max(1, Math.round(registro.minutos / 5));

    eventos.push({
      id: `lectura-${registro.id ?? registro.creadoEn ?? registro.fecha}`,
      tipo: 'lectura',
      etiquetaTipo: 'Lectura',
      tonoTipo: 'restauracion',
      fechaISO: registro.fecha,
      ordenTiempo: registro.creadoEn ?? 0,
      titulo: nombreLibro,
      subtitulo: detalles.length > 0 ? detalles.join(' · ') : undefined,
      duracionMin: registro.minutos,
      estadoEtiqueta: 'Registrada',
      recompensas: [`+${vinculoEstimado} vínculo Bibliotecaria`],
      reflexion: registro.reflexion,
    });
  }

  return eventos.toSorted((a, b) => {
    if (a.fechaISO !== b.fechaISO) {
      return b.fechaISO.localeCompare(a.fechaISO);
    }
    return b.ordenTiempo - a.ordenTiempo;
  });
}

/** Indica si una fecha local `AAAA-MM-DD` pertenece al período seleccionado. */
export function perteneceAPeriodo(
  fechaISO: string,
  periodo: PeriodoFiltroHistorial,
  hoyISO: string,
): boolean {
  if (periodo === 'todo') {
    return true;
  }
  if (periodo === 'mes') {
    return fechaISO.length >= 7 && fechaISO.slice(0, 7) === hoyISO.slice(0, 7);
  }
  const diasAtras = periodo === '7d' ? -6 : -29;
  const inicioISO = sumarDiasFechaISO(hoyISO, diasAtras);
  return fechaISO >= inicioISO && fechaISO <= hoyISO;
}

/** Filtra y ordena (más reciente primero) la línea de tiempo unificada del historial. */
export function filtrarEventosHistorial(
  eventos: readonly EventoHistorial[],
  opciones: OpcionesFiltroHistorial,
): EventoHistorial[] {
  const consulta = opciones.busqueda.trim().toLowerCase();

  return eventos
    .filter((evento) => {
      if (opciones.tipo === 'misiones' && evento.tipo !== 'mision') {
        return false;
      }
      if (opciones.tipo === 'expediciones' && evento.tipo !== 'expedicion') {
        return false;
      }
      if (opciones.tipo === 'lecturas' && evento.tipo !== 'lectura') {
        return false;
      }
      if (!perteneceAPeriodo(evento.fechaISO, opciones.periodo, opciones.hoyISO)) {
        return false;
      }
      if (opciones.soloConReflexion && !evento.reflexion?.trim()) {
        return false;
      }
      if (!consulta) {
        return true;
      }
      return (
        evento.titulo.toLowerCase().includes(consulta) ||
        (evento.subtitulo?.toLowerCase().includes(consulta) ?? false) ||
        evento.etiquetaTipo.toLowerCase().includes(consulta) ||
        (evento.reflexion?.toLowerCase().includes(consulta) ?? false)
      );
    })
    .toSorted((a, b) => {
      if (a.fechaISO !== b.fechaISO) {
        return b.fechaISO.localeCompare(a.fechaISO);
      }
      return b.ordenTiempo - a.ordenTiempo;
    });
}

/** Calcula los totales agregados de un conjunto de eventos del historial. */
export function calcularResumenPeriodo(
  eventos: readonly EventoHistorial[],
): ResumenPeriodoHistorial {
  let minutosExpediciones = 0;
  let minutosLectura = 0;
  let misionesCompletadas = 0;
  let sesionesLectura = 0;
  let expedicionesCerradas = 0;

  for (const evento of eventos) {
    if (evento.tipo === 'mision') {
      misionesCompletadas += 1;
    } else if (evento.tipo === 'expedicion') {
      expedicionesCerradas += 1;
      minutosExpediciones += Math.max(0, evento.duracionMin ?? 0);
    } else if (evento.tipo === 'lectura') {
      sesionesLectura += 1;
      minutosLectura += Math.max(0, evento.duracionMin ?? 0);
    }
  }

  return {
    minutosTotales: minutosExpediciones + minutosLectura,
    minutosExpediciones,
    minutosLectura,
    misionesCompletadas,
    sesionesLectura,
    expedicionesCerradas,
  };
}

/** Formatea una cantidad de minutos en un texto legible (ej. `1 h 25 min`). */
export function formatearDuracionMinutos(minutosTotales: number): string {
  const seguros = Math.max(0, Math.round(minutosTotales));
  if (seguros < 60) {
    return `${seguros} min`;
  }
  const horas = Math.floor(seguros / 60);
  const resto = seguros % 60;
  if (resto === 0) {
    return `${horas} h`;
  }
  return `${horas} h ${resto} min`;
}

/** Formatea una fecha local `AAAA-MM-DD` en `DD/MM/AAAA` sin deriva horaria UTC. */
export function formatearFechaHistorial(fechaISO: string): string {
  return formatearFechaDDMMAAAA(fechaISO) || fechaISO;
}
