import { obtenerFechaLocalISO } from '../../domain/fechas';
import { calcularRecompensaMision } from '../../domain/recompensas';
import type {
  Expedicion,
  Libro,
  Mision,
  RegistroLectura,
} from '../../domain/tipos';

export type TipoFiltroHistorial =
  | 'todas'
  | 'misiones'
  | 'expediciones'
  | 'lecturas';

export type TipoEventoHistorial = 'mision' | 'expedicion' | 'lectura';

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
}): EventoHistorial[] {
  const librosPorId = new Map<number, Libro>();
  for (const libro of params.libros) {
    if (libro.id !== undefined) {
      librosPorId.set(libro.id, libro);
    }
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

    eventos.push({
      id: `expedicion-${expedicion.id ?? expedicion.iniciadaEn}`,
      tipo: 'expedicion',
      etiquetaTipo: 'Expedición',
      tonoTipo: 'xp',
      fechaISO,
      ordenTiempo: referenciaMs,
      titulo: expedicion.actividad,
      subtitulo:
        expedicion.personajesIds.length > 0
          ? `Participantes: ${expedicion.personajesIds.length}`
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

/** Formatea una fecha local `AAAA-MM-DD` sin deriva horaria UTC. */
export function formatearFechaHistorial(fechaISO: string): string {
  const partes = fechaISO.split('-').map(Number);
  if (partes.length !== 3 || partes.some((n) => !Number.isFinite(n))) {
    return fechaISO;
  }
  const [anio, mes, dia] = partes;
  const fechaLocal = new Date(anio, mes - 1, dia);
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(fechaLocal);
}
