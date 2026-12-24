import { obtenerFechaLocalISO } from '../../domain/fechas';
import {
  calcularXpRequeridaNivel,
  obtenerProgresoVinculo,
} from '../../domain/progresion';
import type {
  Expedicion,
  Libro,
  Mision,
  Personaje,
  RegistroLectura,
} from '../../domain/tipos';

const MILISEGUNDOS_POR_MINUTO = 60_000;
const LIMITE_ULTIMAS_EXPEDICIONES = 5;

/** Métricas específicas según el rol narrativo y funcional del personaje. */
export type MetricasPorRol =
  | {
      rol: 'guia';
      misionesCompletadas: number;
      misionesCompletadasHoy: number;
      diasActivosMisiones: number;
    }
  | {
      rol: 'bibliotecaria';
      sesionesLectura: number;
      minutosTotalesLectura: number;
      paginasLeidasTotales: number;
      librosCompletados: number;
    }
  | {
      rol: 'aventurero';
      misionesCompletadasConXp: number;
      porcentajeParticipacionExpediciones: number;
    };

/** Resumen consolidado de progresión, expediciones y rol para un personaje. */
export interface EstadisticasDetalladasPersonaje {
  nivel: number;
  xpActual: number;
  xpSiguienteNivel: number;
  xpFaltante: number;
  porcentajeXp: number;
  xpTotalHistorica: number;
  nivelVinculo: number;
  puntosVinculoTotales: number;
  puntosEnNivelActual: number;
  puntosPorNivel: number;
  puntosFaltantesVinculo: number;
  porcentajeVinculo: number;
  totalExpediciones: number;
  completadas: number;
  interrumpidas: number;
  activas: number;
  tasaFinalizacionPorcentaje: number;
  tiempoTotalMs: number;
  duracionPromedioMs: number;
  expedicionMasLargaMs: number;
  xpGeneradaExpediciones: number;
  monedasGeneradasExpediciones: number;
  materialesGeneradosExpediciones: number;
  vinculoGeneradoExpediciones: number;
  ultimaExpedicionEn?: number;
  ultimasExpediciones: Expedicion[];
  expedicionEnCurso?: Expedicion;
  metricasRol: MetricasPorRol;
}

/** Colecciones locales necesarias para derivar las estadísticas de un personaje. */
export interface ContextoEstadisticasPersonaje {
  expediciones: Expedicion[];
  misiones: Mision[];
  libros: Libro[];
  registrosLectura: RegistroLectura[];
  fechaHoyISO?: string;
}

function asegurarNumeroNoNegativo(valor: number): number {
  return Number.isFinite(valor) ? Math.max(0, valor) : 0;
}

function calcularPorcentajeEntero(actual: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((asegurarNumeroNoNegativo(actual) / total) * 100));
}

function obtenerMarcaOrdenExpedicion(expedicion: Expedicion): number {
  return expedicion.finalizadaEn ?? expedicion.iniciadaEn;
}

function resolverFechaCierreMision(mision: Mision): string {
  if (mision.completadaEn !== undefined && Number.isFinite(mision.completadaEn)) {
    return obtenerFechaLocalISO(new Date(mision.completadaEn));
  }
  return mision.fecha;
}

/**
 * Calcula los milisegundos acreditables de una expedición según su estado.
 * Las activas aún no acreditan tiempo; las interrumpidas se acotan a lo planificado.
 */
export function calcularDuracionAcreditableExpedicionMs(
  expedicion: Expedicion,
): number {
  if (expedicion.estado === 'activa') {
    return 0;
  }
  const planificada = asegurarNumeroNoNegativo(expedicion.duracionPlanificadaMs);
  if (expedicion.estado === 'interrumpida') {
    const real = asegurarNumeroNoNegativo(expedicion.duracionRealMs);
    return Math.min(real, planificada);
  }
  return planificada;
}

/** Formatea una duración en milisegundos a texto compacto en español (h y min). */
export function formatearDuracionLegible(ms: number): string {
  const minutosTotales = Math.floor(
    asegurarNumeroNoNegativo(ms) / MILISEGUNDOS_POR_MINUTO,
  );
  const horas = Math.floor(minutosTotales / 60);
  const minutos = minutosTotales % 60;

  if (horas === 0) {
    return `${minutos} min`;
  }
  if (minutos === 0) {
    return `${horas} h`;
  }
  return `${horas} h ${minutos} min`;
}

function calcularMetricasPorRol(
  personaje: Personaje,
  contexto: ContextoEstadisticasPersonaje,
  cerradasPersonaje: number,
  totalCerradasJugador: number,
): MetricasPorRol {
  const misionesCompletadas = contexto.misiones.filter(
    (mision) => mision.estado === 'completada',
  );

  if (personaje.rol === 'guia') {
    const fechaHoy = contexto.fechaHoyISO ?? obtenerFechaLocalISO();
    const diasActivos = new Set<string>();
    let misionesCompletadasHoy = 0;

    for (const mision of misionesCompletadas) {
      const fechaCierre = resolverFechaCierreMision(mision);
      if (fechaCierre === fechaHoy) {
        misionesCompletadasHoy += 1;
      }
      if (fechaCierre) {
        diasActivos.add(fechaCierre);
      }
    }

    return {
      rol: 'guia',
      misionesCompletadas: misionesCompletadas.length,
      misionesCompletadasHoy,
      diasActivosMisiones: diasActivos.size,
    };
  }

  if (personaje.rol === 'bibliotecaria') {
    let minutosTotalesLectura = 0;
    let paginasLeidasTotales = 0;

    for (const registro of contexto.registrosLectura) {
      minutosTotalesLectura += asegurarNumeroNoNegativo(registro.minutos);
      paginasLeidasTotales += asegurarNumeroNoNegativo(registro.paginasLeidas);
    }

    const librosCompletados = contexto.libros.filter(
      (libro) => libro.estado === 'completado',
    ).length;

    return {
      rol: 'bibliotecaria',
      sesionesLectura: contexto.registrosLectura.length,
      minutosTotalesLectura,
      paginasLeidasTotales,
      librosCompletados,
    };
  }

  return {
    rol: 'aventurero',
    misionesCompletadasConXp: misionesCompletadas.length,
    porcentajeParticipacionExpediciones:
      totalCerradasJugador > 0
        ? Math.round((cerradasPersonaje / totalCerradasJugador) * 100)
        : 0,
  };
}

/** Calcula de forma pura las estadísticas detalladas y de rol para un personaje. */
export function calcularEstadisticasPersonaje(
  personaje: Personaje,
  contexto: ContextoEstadisticasPersonaje,
): EstadisticasDetalladasPersonaje {
  const nivel = Math.max(1, Math.floor(asegurarNumeroNoNegativo(personaje.nivel)));
  const xpActual = asegurarNumeroNoNegativo(personaje.xp);
  const xpSiguienteNivel = calcularXpRequeridaNivel(nivel);
  const xpFaltante = Math.max(0, xpSiguienteNivel - xpActual);
  const porcentajeXp = calcularPorcentajeEntero(xpActual, xpSiguienteNivel);

  let xpTotalHistorica = xpActual;
  for (let n = 1; n < nivel; n += 1) {
    xpTotalHistorica += calcularXpRequeridaNivel(n);
  }

  const puntosVinculoTotales = Math.floor(
    asegurarNumeroNoNegativo(personaje.puntosVinculo),
  );
  const { nivelVinculo, puntosEnNivelActual, puntosPorNivel } =
    obtenerProgresoVinculo(puntosVinculoTotales);
  const puntosFaltantesVinculo = Math.max(0, puntosPorNivel - puntosEnNivelActual);
  const porcentajeVinculo = calcularPorcentajeEntero(
    puntosEnNivelActual,
    puntosPorNivel,
  );

  let totalCerradasJugador = 0;
  let completadas = 0;
  let interrumpidas = 0;
  let activas = 0;
  let tiempoTotalMs = 0;
  let expedicionMasLargaMs = 0;
  let xpGeneradaExpediciones = 0;
  let monedasGeneradasExpediciones = 0;
  let materialesGeneradosExpediciones = 0;
  let vinculoGeneradoExpediciones = 0;
  let expedicionEnCurso: Expedicion | undefined;
  const expedicionesPersonaje: Expedicion[] = [];

  for (const expedicion of contexto.expediciones) {
    const esCerrada =
      expedicion.estado === 'completada' || expedicion.estado === 'interrumpida';
    if (esCerrada) {
      totalCerradasJugador += 1;
    }

    const participantesUnicos = new Set(expedicion.personajesIds);
    if (!participantesUnicos.has(personaje.id)) {
      continue;
    }

    expedicionesPersonaje.push(expedicion);

    if (expedicion.estado === 'activa') {
      activas += 1;
      if (expedicionEnCurso === undefined) {
        expedicionEnCurso = expedicion;
      }
      continue;
    }

    if (expedicion.estado === 'completada') {
      completadas += 1;
    } else {
      interrumpidas += 1;
    }

    const duracionAcreditable = calcularDuracionAcreditableExpedicionMs(expedicion);
    tiempoTotalMs += duracionAcreditable;
    if (duracionAcreditable > expedicionMasLargaMs) {
      expedicionMasLargaMs = duracionAcreditable;
    }

    xpGeneradaExpediciones += asegurarNumeroNoNegativo(expedicion.xpGanada);
    monedasGeneradasExpediciones += asegurarNumeroNoNegativo(
      expedicion.monedasGanadas,
    );
    materialesGeneradosExpediciones += asegurarNumeroNoNegativo(
      expedicion.materialesGanados ?? 0,
    );
    vinculoGeneradoExpediciones += asegurarNumeroNoNegativo(
      expedicion.puntosVinculoGanados ?? 0,
    );
  }

  const cerradasPersonaje = completadas + interrumpidas;
  const tasaFinalizacionPorcentaje =
    cerradasPersonaje > 0 ? Math.round((completadas / cerradasPersonaje) * 100) : 0;
  const duracionPromedioMs =
    cerradasPersonaje > 0 ? Math.round(tiempoTotalMs / cerradasPersonaje) : 0;

  const ultimasExpediciones = [...expedicionesPersonaje]
    .sort((a, b) => {
      const diferenciaFecha =
        obtenerMarcaOrdenExpedicion(b) - obtenerMarcaOrdenExpedicion(a);
      if (diferenciaFecha !== 0) {
        return diferenciaFecha;
      }
      return (b.id ?? 0) - (a.id ?? 0);
    })
    .slice(0, LIMITE_ULTIMAS_EXPEDICIONES);

  const ultimaExpedicionEn =
    ultimasExpediciones.length > 0
      ? obtenerMarcaOrdenExpedicion(ultimasExpediciones[0])
      : undefined;

  const metricasRol = calcularMetricasPorRol(
    personaje,
    contexto,
    cerradasPersonaje,
    totalCerradasJugador,
  );

  return {
    nivel,
    xpActual,
    xpSiguienteNivel,
    xpFaltante,
    porcentajeXp,
    xpTotalHistorica,
    nivelVinculo,
    puntosVinculoTotales,
    puntosEnNivelActual,
    puntosPorNivel,
    puntosFaltantesVinculo,
    porcentajeVinculo,
    totalExpediciones: expedicionesPersonaje.length,
    completadas,
    interrumpidas,
    activas,
    tasaFinalizacionPorcentaje,
    tiempoTotalMs,
    duracionPromedioMs,
    expedicionMasLargaMs,
    xpGeneradaExpediciones,
    monedasGeneradasExpediciones,
    materialesGeneradosExpediciones,
    vinculoGeneradoExpediciones,
    ultimaExpedicionEn,
    ultimasExpediciones,
    expedicionEnCurso,
    metricasRol,
  };
}
