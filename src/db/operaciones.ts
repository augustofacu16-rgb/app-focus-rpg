import balance from '../content/balance.json';
import { calcularEstadoBiblioteca } from '../domain/biblioteca';
import { obtenerFechaLocalISO, sumarDiasFechaISO } from '../domain/fechas';
import { aplicarExperiencia, aplicarVinculo } from '../domain/progresion';
import { calcularRachaFlexible } from '../domain/rachas';
import {
  calcularRecompensaExpedicion,
  calcularRecompensaMision,
} from '../domain/recompensas';
import type {
  Dificultad,
  EstadoExpedicion,
  EstadoVisualEdificio,
  Expedicion,
  Libro,
  Mision,
  Prioridad,
  Recursos,
  RegistroLectura,
} from '../domain/tipos';
import { type BaseDatosFocus, db } from './baseDatos';

/** Resumen de subida de nivel de un personaje tras recibir experiencia. */
export interface CambioNivelPersonaje {
  id: string;
  nombre: string;
  nivelAnterior: number;
  nivelNuevo: number;
  nivelesSubidos: number;
}

/** Resumen de subida de vínculo de un personaje tras una interacción. */
export interface CambioVinculoPersonaje {
  id: string;
  nombre: string;
  nivelAnterior: number;
  nivelNuevo: number;
  nivelesVinculoSubidos: number;
  puntosGanados: number;
}

/** Resultado idempotente al completar una misión sin temporizador. */
export interface ResultadoCompletarMision {
  yaCompletada: boolean;
  xpGanada: number;
  monedasGanadas: number;
  puntosVinculoGuia: number;
  subidasNivel: CambioNivelPersonaje[];
  subidasVinculo: CambioVinculoPersonaje[];
}

/** Resultado idempotente al cerrar una expedición de enfoque. */
export interface ResultadoFinalizarExpedicion {
  yaFinalizada: boolean;
  estado: EstadoExpedicion;
  duracionRealMs: number;
  xpGanada: number;
  monedasGanadas: number;
  materialesGanados: number;
  puntosVinculoGanados: number;
  aplicoTopeDiario: boolean;
  subidasNivel: CambioNivelPersonaje[];
  subidasVinculo: CambioVinculoPersonaje[];
}

/** Resultado al registrar una nueva sesión de lectura. */
export interface ResultadoRegistrarLectura {
  registroId: number;
  estadoBiblioteca: EstadoVisualEdificio;
  cambioEstado: boolean;
  puntosVinculoGanados: number;
}

/** Resultado idempotente al marcar un libro como completado. */
export interface ResultadoCompletarLibro {
  yaCompletado: boolean;
  estadoBiblioteca: EstadoVisualEdificio;
  cambioEstado: boolean;
  bonificacionVinculo: number;
}

function duracionAcreditableExpedicionMs(expedicion: Expedicion): number {
  const planificada = Math.max(0, expedicion.duracionPlanificadaMs);
  if (expedicion.estado === 'interrumpida') {
    return Math.min(Math.max(0, expedicion.duracionRealMs), planificada);
  }
  return planificada;
}

function recolectarFechasActivas(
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

async function obtenerRecursosPrincipales(
  base: BaseDatosFocus,
): Promise<Recursos> {
  const existentes = await base.recursos.get('principal');
  if (existentes) {
    return existentes;
  }
  const inicial: Recursos = {
    id: 'principal',
    monedas: balance.recursosIniciales.monedas,
    materiales: balance.recursosIniciales.materiales,
  };
  await base.recursos.add(inicial);
  return inicial;
}

async function recalcularYGuardarBiblioteca(
  base: BaseDatosFocus,
  deltaVinculoBibliotecaria = 0,
): Promise<{ estadoBiblioteca: EstadoVisualEdificio; cambioEstado: boolean }> {
  const [registros, libros, bibliotecaActual] = await Promise.all([
    base.registrosLectura.toArray(),
    base.libros.toArray(),
    base.edificios.get('biblioteca'),
  ]);

  const minutosTotales = registros.reduce(
    (acum, registro) => acum + Math.max(0, registro.minutos),
    0,
  );
  const librosCompletados = libros.filter(
    (libro) => libro.estado === 'completado',
  ).length;
  const nuevoEstado = calcularEstadoBiblioteca(
    minutosTotales,
    librosCompletados,
  );
  const estadoAnterior = bibliotecaActual?.estadoVisual ?? 'danada';

  await base.edificios.put({
    id: 'biblioteca',
    tipo: 'biblioteca',
    minutosTotales,
    librosCompletados,
    estadoVisual: nuevoEstado.estadoVisual,
  });

  if (deltaVinculoBibliotecaria > 0) {
    const bibliotecaria = await base.personajes.get('bibliotecaria');
    if (bibliotecaria) {
      const resultadoVinculo = aplicarVinculo(
        bibliotecaria,
        deltaVinculoBibliotecaria,
      );
      await base.personajes.update('bibliotecaria', {
        puntosVinculo: resultadoVinculo.puntosVinculo,
        nivelVinculo: resultadoVinculo.nivelVinculo,
      });
    }
  }

  return {
    estadoBiblioteca: nuevoEstado.estadoVisual,
    cambioEstado: estadoAnterior !== nuevoEstado.estadoVisual,
  };
}

/** Crea una nueva misión diaria en estado pendiente. */
export async function crearMision(
  datos: {
    titulo: string;
    prioridad: Prioridad;
    dificultad: Dificultad;
    fecha?: string;
  },
  base: BaseDatosFocus = db,
): Promise<number> {
  const titulo = datos.titulo.trim();
  if (!titulo) {
    throw new Error('El título de la misión es obligatorio.');
  }

  const id = await base.misiones.add({
    titulo,
    prioridad: datos.prioridad,
    dificultad: datos.dificultad,
    fecha: datos.fecha ?? obtenerFechaLocalISO(),
    estado: 'pendiente',
    creadaEn: Date.now(),
  });

  return id!;
}

/** Actualiza los campos editables de una misión existente. */
export async function editarMision(
  id: number,
  cambios: Partial<
    Pick<Mision, 'titulo' | 'prioridad' | 'dificultad' | 'fecha'>
  >,
  base: BaseDatosFocus = db,
): Promise<void> {
  const existente = await base.misiones.get(id);
  if (!existente) {
    throw new Error('No se encontró la misión solicitada.');
  }

  const actualizacion: Partial<Mision> = {};
  if (cambios.titulo !== undefined) {
    const titulo = cambios.titulo.trim();
    if (!titulo) {
      throw new Error('El título de la misión no puede quedar vacío.');
    }
    actualizacion.titulo = titulo;
  }
  if (cambios.prioridad !== undefined) {
    actualizacion.prioridad = cambios.prioridad;
  }
  if (cambios.dificultad !== undefined) {
    actualizacion.dificultad = cambios.dificultad;
  }
  if (cambios.fecha !== undefined) {
    actualizacion.fecha = cambios.fecha;
  }

  await base.misiones.update(id, actualizacion);
}

/** Pospone una misión para el día siguiente sin aplicar penalizaciones. */
export async function posponerMisionParaManana(
  id: number,
  fechaReferenciaISO = obtenerFechaLocalISO(),
  base: BaseDatosFocus = db,
): Promise<void> {
  const existente = await base.misiones.get(id);
  if (!existente) {
    throw new Error('No se encontró la misión solicitada.');
  }
  if (existente.estado === 'completada') {
    return;
  }

  await base.misiones.update(id, {
    fecha: sumarDiasFechaISO(fechaReferenciaISO, 1),
    estado: 'pospuesta',
  });
}

/** Reactiva una misión pospuesta moviéndola a la fecha local de hoy. */
export async function reactivarMisionHoy(
  id: number,
  fechaHoyISO = obtenerFechaLocalISO(),
  base: BaseDatosFocus = db,
): Promise<void> {
  const existente = await base.misiones.get(id);
  if (!existente) {
    throw new Error('No se encontró la misión solicitada.');
  }
  if (existente.estado === 'completada') {
    return;
  }

  await base.misiones.update(id, {
    fecha: fechaHoyISO,
    estado: 'pendiente',
  });
}

/** Elimina una misión de la base local. */
export async function eliminarMision(
  id: number,
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.misiones.delete(id);
}

/**
 * Marca una misión como completada sin temporizador de forma atómica e idempotente.
 * Acredita monedas, vínculo con la Guía y experiencia a los personajes aventureros.
 */
export async function completarMisionSinTemporizador(
  id: number,
  base: BaseDatosFocus = db,
): Promise<ResultadoCompletarMision> {
  return base.transaction(
    'rw',
    [base.misiones, base.recursos, base.personajes],
    async () => {
      const mision = await base.misiones.get(id);
      if (!mision) {
        throw new Error('No se encontró la misión solicitada.');
      }

      if (mision.estado === 'completada') {
        return {
          yaCompletada: true,
          xpGanada: 0,
          monedasGanadas: 0,
          puntosVinculoGuia: 0,
          subidasNivel: [],
          subidasVinculo: [],
        };
      }

      const recompensa = calcularRecompensaMision(
        mision.dificultad,
        mision.prioridad,
      );

      await base.misiones.update(id, {
        estado: 'completada',
        completadaEn: Date.now(),
      });

      const recursos = await obtenerRecursosPrincipales(base);
      await base.recursos.update('principal', {
        monedas: recursos.monedas + recompensa.monedas,
      });

      const subidasNivel: CambioNivelPersonaje[] = [];
      const subidasVinculo: CambioVinculoPersonaje[] = [];
      const personajes = await base.personajes.toArray();

      for (const pj of personajes) {
        const cambios: Partial<typeof pj> = {};

        if (pj.id === 'guia') {
          const resultadoVinculo = aplicarVinculo(
            pj,
            recompensa.puntosVinculoGuia,
          );
          cambios.puntosVinculo = resultadoVinculo.puntosVinculo;
          cambios.nivelVinculo = resultadoVinculo.nivelVinculo;
          if (resultadoVinculo.nivelesVinculoSubidos > 0) {
            subidasVinculo.push({
              id: pj.id,
              nombre: pj.nombre,
              nivelAnterior: pj.nivelVinculo,
              nivelNuevo: resultadoVinculo.nivelVinculo,
              nivelesVinculoSubidos: resultadoVinculo.nivelesVinculoSubidos,
              puntosGanados: recompensa.puntosVinculoGuia,
            });
          }
        }

        if (pj.rol === 'aventurero') {
          const resultadoXp = aplicarExperiencia(pj, recompensa.xp);
          cambios.nivel = resultadoXp.nivel;
          cambios.xp = resultadoXp.xp;
          if (resultadoXp.nivelesSubidos > 0) {
            subidasNivel.push({
              id: pj.id,
              nombre: pj.nombre,
              nivelAnterior: pj.nivel,
              nivelNuevo: resultadoXp.nivel,
              nivelesSubidos: resultadoXp.nivelesSubidos,
            });
          }
        }

        if (Object.keys(cambios).length > 0) {
          await base.personajes.update(pj.id, cambios);
        }
      }

      return {
        yaCompletada: false,
        xpGanada: recompensa.xp,
        monedasGanadas: recompensa.monedas,
        puntosVinculoGuia: recompensa.puntosVinculoGuia,
        subidasNivel,
        subidasVinculo,
      };
    },
  );
}

/** Inicia una nueva expedición activa persistiendo su hora real de inicio. */
export async function iniciarExpedicion(
  datos: {
    actividad: string;
    misionId?: number;
    personajesIds: string[];
    duracionPlanificadaMin: number;
    ahoraMs?: number;
  },
  base: BaseDatosFocus = db,
): Promise<number> {
  const actividad = datos.actividad.trim();
  if (!actividad) {
    throw new Error('Indicá la actividad de la expedición.');
  }

  if (
    !Number.isFinite(datos.duracionPlanificadaMin) ||
    datos.duracionPlanificadaMin < 1
  ) {
    throw new Error('La duración planificada debe ser de al menos 1 minuto.');
  }

  const participantes = Array.from(new Set(datos.personajesIds));
  const maxParticipantes = balance.expedicion.maxAventurerosPorExpedicion;
  if (participantes.length < 1 || participantes.length > maxParticipantes) {
    throw new Error(
      `Seleccioná entre 1 y ${maxParticipantes} personajes para la expedición.`,
    );
  }

  return base.transaction(
    'rw',
    [base.expediciones, base.personajes, base.misiones],
    async () => {
      const activas = await base.expediciones
        .where('estado')
        .equals('activa')
        .count();
      if (activas > 0) {
        throw new Error(
          'Ya hay una expedición activa. Finalizala antes de iniciar otra.',
        );
      }

      for (const idPersonaje of participantes) {
        const existe = await base.personajes.get(idPersonaje);
        if (!existe) {
          throw new Error(
            `No se encontró el personaje participante "${idPersonaje}".`,
          );
        }
      }

      if (datos.misionId !== undefined) {
        const mision = await base.misiones.get(datos.misionId);
        if (!mision) {
          throw new Error('La misión vinculada no existe.');
        }
      }

      const id = await base.expediciones.add({
        actividad,
        misionId: datos.misionId,
        personajesIds: participantes,
        duracionPlanificadaMs: Math.round(datos.duracionPlanificadaMin * 60_000),
        iniciadaEn: datos.ahoraMs ?? Date.now(),
        duracionRealMs: 0,
        estado: 'activa',
        xpGanada: 0,
        monedasGanadas: 0,
        materialesGanados: 0,
        puntosVinculoGanados: 0,
      });

      return id!;
    },
  );
}

/**
 * Cierra una expedición activa de forma atómica e idempotente, acreditando
 * recompensas con tope diario, racha flexible, XP y vínculo a participantes.
 */
export async function finalizarExpedicion(
  id: number,
  opciones: {
    interrumpida: boolean;
    ahoraMs?: number;
    fechaHoyISO?: string;
  },
  base: BaseDatosFocus = db,
): Promise<ResultadoFinalizarExpedicion> {
  return base.transaction(
    'rw',
    [
      base.expediciones,
      base.misiones,
      base.registrosLectura,
      base.recursos,
      base.personajes,
    ],
    async () => {
      const expedicion = await base.expediciones.get(id);
      if (!expedicion) {
        throw new Error('No se encontró la expedición solicitada.');
      }

      if (expedicion.estado !== 'activa') {
        return {
          yaFinalizada: true,
          estado: expedicion.estado,
          duracionRealMs: expedicion.duracionRealMs,
          xpGanada: expedicion.xpGanada,
          monedasGanadas: expedicion.monedasGanadas,
          materialesGanados: expedicion.materialesGanados ?? 0,
          puntosVinculoGanados: expedicion.puntosVinculoGanados ?? 0,
          aplicoTopeDiario: false,
          subidasNivel: [],
          subidasVinculo: [],
        };
      }

      const ahora = opciones.ahoraMs ?? Date.now();
      const fechaHoy =
        opciones.fechaHoyISO ?? obtenerFechaLocalISO(new Date(ahora));
      const duracionRealMs = Math.max(0, ahora - expedicion.iniciadaEn);

      const [todasExpediciones, todasMisiones, todosRegistros] =
        await Promise.all([
          base.expediciones.toArray(),
          base.misiones.toArray(),
          base.registrosLectura.toArray(),
        ]);

      let minutosPreviosHoy = 0;
      for (const otra of todasExpediciones) {
        if (otra.id === id || otra.estado === 'activa') {
          continue;
        }
        const fechaOtra = obtenerFechaLocalISO(
          new Date(otra.finalizadaEn ?? otra.iniciadaEn),
        );
        if (fechaOtra === fechaHoy) {
          minutosPreviosHoy += duracionAcreditableExpedicionMs(otra) / 60_000;
        }
      }

      const fechasActivas = recolectarFechasActivas(
        todasMisiones,
        todasExpediciones,
        todosRegistros,
      );
      const racha = calcularRachaFlexible(fechasActivas, fechaHoy);

      const recompensa = calcularRecompensaExpedicion({
        duracionPlanificadaMs: expedicion.duracionPlanificadaMs,
        duracionRealMs,
        interrumpida: opciones.interrumpida,
        minutosPreviosHoy,
        bonificacionRachaPorcentaje: racha.bonificacionPorcentaje,
      });

      const nuevoEstado: EstadoExpedicion = opciones.interrumpida
        ? 'interrumpida'
        : 'completada';

      await base.expediciones.update(id, {
        estado: nuevoEstado,
        finalizadaEn: ahora,
        duracionRealMs,
        xpGanada: recompensa.xpGanada,
        monedasGanadas: recompensa.monedasGanadas,
        materialesGanados: recompensa.materialesGanados,
        puntosVinculoGanados: recompensa.puntosVinculo,
      });

      const recursos = await obtenerRecursosPrincipales(base);
      await base.recursos.update('principal', {
        monedas: recursos.monedas + recompensa.monedasGanadas,
        materiales: recursos.materiales + recompensa.materialesGanados,
      });

      const subidasNivel: CambioNivelPersonaje[] = [];
      const subidasVinculo: CambioVinculoPersonaje[] = [];
      const participantesUnicos = Array.from(new Set(expedicion.personajesIds));

      for (const idPersonaje of participantesUnicos) {
        const pj = await base.personajes.get(idPersonaje);
        if (!pj) {
          continue;
        }

        const resultadoXp = aplicarExperiencia(pj, recompensa.xpGanada);
        const resultadoVinculo = aplicarVinculo(pj, recompensa.puntosVinculo);

        await base.personajes.update(pj.id, {
          nivel: resultadoXp.nivel,
          xp: resultadoXp.xp,
          puntosVinculo: resultadoVinculo.puntosVinculo,
          nivelVinculo: resultadoVinculo.nivelVinculo,
        });

        if (resultadoXp.nivelesSubidos > 0) {
          subidasNivel.push({
            id: pj.id,
            nombre: pj.nombre,
            nivelAnterior: pj.nivel,
            nivelNuevo: resultadoXp.nivel,
            nivelesSubidos: resultadoXp.nivelesSubidos,
          });
        }

        if (resultadoVinculo.nivelesVinculoSubidos > 0) {
          subidasVinculo.push({
            id: pj.id,
            nombre: pj.nombre,
            nivelAnterior: pj.nivelVinculo,
            nivelNuevo: resultadoVinculo.nivelVinculo,
            nivelesVinculoSubidos: resultadoVinculo.nivelesVinculoSubidos,
            puntosGanados: recompensa.puntosVinculo,
          });
        }
      }

      return {
        yaFinalizada: false,
        estado: nuevoEstado,
        duracionRealMs,
        xpGanada: recompensa.xpGanada,
        monedasGanadas: recompensa.monedasGanadas,
        materialesGanados: recompensa.materialesGanados,
        puntosVinculoGanados: recompensa.puntosVinculo,
        aplicoTopeDiario: recompensa.aplicoTopeDiario,
        subidasNivel,
        subidasVinculo,
      };
    },
  );
}

/** Agrega un nuevo libro a la biblioteca personal. */
export async function crearLibro(
  datos: {
    titulo: string;
    autor?: string;
    paginasTotales?: number;
    capituloActual?: string;
    portada?: string;
  },
  base: BaseDatosFocus = db,
): Promise<number> {
  const titulo = datos.titulo.trim();
  if (!titulo) {
    throw new Error('El título del libro es obligatorio.');
  }

  if (
    datos.paginasTotales !== undefined &&
    (!Number.isFinite(datos.paginasTotales) || datos.paginasTotales < 1)
  ) {
    throw new Error('La cantidad total de páginas debe ser mayor que 0.');
  }

  const id = await base.libros.add({
    titulo,
    autor: datos.autor?.trim() || undefined,
    paginasTotales:
      datos.paginasTotales !== undefined
        ? Math.round(datos.paginasTotales)
        : undefined,
    paginaActual: 0,
    capituloActual: datos.capituloActual?.trim() || undefined,
    portada: datos.portada?.trim() || undefined,
    estado: 'leyendo',
    iniciadoEn: Date.now(),
  });

  return id!;
}

/** Edita manualmente los metadatos o el progreso de un libro. */
export async function editarLibro(
  id: number,
  cambios: Partial<
    Pick<
      Libro,
      | 'titulo'
      | 'autor'
      | 'paginasTotales'
      | 'paginaActual'
      | 'capituloActual'
      | 'portada'
      | 'notaFinal'
    >
  >,
  base: BaseDatosFocus = db,
): Promise<void> {
  const existente = await base.libros.get(id);
  if (!existente) {
    throw new Error('No se encontró el libro solicitado.');
  }

  const actualizacion: Partial<Libro> = {};

  if ('titulo' in cambios && cambios.titulo !== undefined) {
    const titulo = cambios.titulo.trim();
    if (!titulo) {
      throw new Error('El título del libro no puede quedar vacío.');
    }
    actualizacion.titulo = titulo;
  }

  if ('autor' in cambios) {
    actualizacion.autor = cambios.autor?.trim() || undefined;
  }

  if ('paginasTotales' in cambios) {
    if (
      cambios.paginasTotales !== undefined &&
      (!Number.isFinite(cambios.paginasTotales) || cambios.paginasTotales < 1)
    ) {
      throw new Error('La cantidad total de páginas debe ser mayor que 0.');
    }
    actualizacion.paginasTotales =
      cambios.paginasTotales !== undefined
        ? Math.round(cambios.paginasTotales)
        : undefined;
  }

  if ('paginaActual' in cambios && cambios.paginaActual !== undefined) {
    actualizacion.paginaActual = Math.max(0, Math.round(cambios.paginaActual));
  }

  const topePaginas =
    'paginasTotales' in actualizacion
      ? actualizacion.paginasTotales
      : existente.paginasTotales;
  if (topePaginas !== undefined) {
    const paginaResultante =
      actualizacion.paginaActual ?? existente.paginaActual;
    if (paginaResultante > topePaginas) {
      actualizacion.paginaActual = topePaginas;
    }
  }

  if ('capituloActual' in cambios) {
    actualizacion.capituloActual = cambios.capituloActual?.trim() || undefined;
  }

  if ('portada' in cambios) {
    actualizacion.portada = cambios.portada?.trim() || undefined;
  }

  if ('notaFinal' in cambios) {
    actualizacion.notaFinal = cambios.notaFinal?.trim() || undefined;
  }

  await base.libros.update(id, actualizacion);
}

/** Elimina un libro junto con sus sesiones de lectura y recalcula la biblioteca. */
export async function eliminarLibro(
  id: number,
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction(
    'rw',
    [base.libros, base.registrosLectura, base.edificios, base.personajes],
    async () => {
      await base.registrosLectura.where('libroId').equals(id).delete();
      await base.libros.delete(id);
      await recalcularYGuardarBiblioteca(base);
    },
  );
}

/** Registra una sesión de lectura, actualiza el libro, el vínculo y la biblioteca. */
export async function registrarSesionLectura(
  datos: {
    libroId: number;
    minutos: number;
    paginasLeidas: number;
    capitulo?: string;
    reflexion?: string;
    fecha?: string;
  },
  base: BaseDatosFocus = db,
): Promise<ResultadoRegistrarLectura> {
  if (!Number.isFinite(datos.minutos) || datos.minutos < 1) {
    throw new Error('La sesión debe registrar al menos 1 minuto de lectura.');
  }
  if (!Number.isFinite(datos.paginasLeidas) || datos.paginasLeidas < 0) {
    throw new Error('Las páginas leídas no pueden ser negativas.');
  }

  const minutos = Math.round(datos.minutos);
  const paginasLeidas = Math.round(datos.paginasLeidas);
  const puntosVinculoGanados = Math.max(1, Math.round(minutos / 5));

  return base.transaction(
    'rw',
    [base.libros, base.registrosLectura, base.edificios, base.personajes],
    async () => {
      const libro = await base.libros.get(datos.libroId);
      if (!libro) {
        throw new Error('No se encontró el libro seleccionado.');
      }

      const registroId = await base.registrosLectura.add({
        libroId: datos.libroId,
        fecha: datos.fecha ?? obtenerFechaLocalISO(),
        minutos,
        paginasLeidas,
        capitulo: datos.capitulo?.trim() || undefined,
        reflexion: datos.reflexion?.trim() || undefined,
        creadoEn: Date.now(),
      });

      const paginaCalculada = Math.max(0, libro.paginaActual + paginasLeidas);
      const paginaActual =
        libro.paginasTotales !== undefined
          ? Math.min(paginaCalculada, libro.paginasTotales)
          : paginaCalculada;

      await base.libros.update(datos.libroId, {
        paginaActual,
        ...(datos.capitulo !== undefined
          ? { capituloActual: datos.capitulo.trim() || undefined }
          : {}),
      });

      const { estadoBiblioteca, cambioEstado } =
        await recalcularYGuardarBiblioteca(base, puntosVinculoGanados);

      return {
        registroId: registroId!,
        estadoBiblioteca,
        cambioEstado,
        puntosVinculoGanados,
      };
    },
  );
}

/** Edita una sesión de lectura existente ajustando páginas del libro y biblioteca. */
export async function editarSesionLectura(
  registroId: number,
  cambios: Partial<
    Pick<
      RegistroLectura,
      'fecha' | 'minutos' | 'paginasLeidas' | 'capitulo' | 'reflexion'
    >
  >,
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction(
    'rw',
    [base.libros, base.registrosLectura, base.edificios, base.personajes],
    async () => {
      const anterior = await base.registrosLectura.get(registroId);
      if (!anterior) {
        throw new Error('No se encontró la sesión de lectura solicitada.');
      }

      const actualizacion: Partial<RegistroLectura> = {};
      if (cambios.fecha !== undefined) {
        actualizacion.fecha = cambios.fecha;
      }
      if (cambios.minutos !== undefined) {
        if (!Number.isFinite(cambios.minutos) || cambios.minutos < 1) {
          throw new Error('Los minutos de lectura deben ser al menos 1.');
        }
        actualizacion.minutos = Math.round(cambios.minutos);
      }

      let deltaPaginas = 0;
      if (cambios.paginasLeidas !== undefined) {
        if (
          !Number.isFinite(cambios.paginasLeidas) ||
          cambios.paginasLeidas < 0
        ) {
          throw new Error('Las páginas leídas no pueden ser negativas.');
        }
        const nuevasPaginas = Math.round(cambios.paginasLeidas);
        deltaPaginas = nuevasPaginas - anterior.paginasLeidas;
        actualizacion.paginasLeidas = nuevasPaginas;
      }

      if ('capitulo' in cambios) {
        actualizacion.capitulo = cambios.capitulo?.trim() || undefined;
      }
      if ('reflexion' in cambios) {
        actualizacion.reflexion = cambios.reflexion?.trim() || undefined;
      }

      await base.registrosLectura.update(registroId, actualizacion);

      if (deltaPaginas !== 0) {
        const libro = await base.libros.get(anterior.libroId);
        if (libro) {
          const paginaCalculada = Math.max(0, libro.paginaActual + deltaPaginas);
          const paginaActual =
            libro.paginasTotales !== undefined
              ? Math.min(paginaCalculada, libro.paginasTotales)
              : paginaCalculada;
          await base.libros.update(libro.id!, { paginaActual });
        }
      }

      await recalcularYGuardarBiblioteca(base);
    },
  );
}

/** Elimina una sesión de lectura y recalcula el estado de la biblioteca. */
export async function eliminarSesionLectura(
  registroId: number,
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction(
    'rw',
    [base.libros, base.registrosLectura, base.edificios, base.personajes],
    async () => {
      await base.registrosLectura.delete(registroId);
      await recalcularYGuardarBiblioteca(base);
    },
  );
}

/** Marca un libro como completado de forma idempotente y premia el vínculo con la Bibliotecaria. */
export async function completarLibro(
  libroId: number,
  notaFinal?: string,
  base: BaseDatosFocus = db,
): Promise<ResultadoCompletarLibro> {
  return base.transaction(
    'rw',
    [base.libros, base.registrosLectura, base.edificios, base.personajes],
    async () => {
      const libro = await base.libros.get(libroId);
      if (!libro) {
        throw new Error('No se encontró el libro solicitado.');
      }

      if (libro.estado === 'completado') {
        const biblioteca = await base.edificios.get('biblioteca');
        return {
          yaCompletado: true,
          estadoBiblioteca: biblioteca?.estadoVisual ?? 'danada',
          cambioEstado: false,
          bonificacionVinculo: 0,
        };
      }

      await base.libros.update(libroId, {
        estado: 'completado',
        completadoEn: Date.now(),
        ...(notaFinal !== undefined
          ? { notaFinal: notaFinal.trim() || undefined }
          : {}),
      });

      const bonificacionVinculo =
        balance.biblioteca.bonificacionLibroCompletado
          .puntosVinculoBibliotecaria;

      const { estadoBiblioteca, cambioEstado } =
        await recalcularYGuardarBiblioteca(base, bonificacionVinculo);

      return {
        yaCompletado: false,
        estadoBiblioteca,
        cambioEstado,
        bonificacionVinculo,
      };
    },
  );
}

/** Registra que la bienvenida diaria ya se mostró en la fecha local indicada (OPEN-07). */
export async function registrarBienvenidaDiaria(
  fechaISO = obtenerFechaLocalISO(),
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction('rw', [base.estadoJugador], async () => {
    const actual = await base.estadoJugador.get('principal');
    if (!actual) {
      await base.estadoJugador.add({
        id: 'principal',
        ultimaBienvenidaFecha: fechaISO,
        eventosVistosIds: [],
      });
      return;
    }

    await base.estadoJugador.update('principal', {
      ultimaBienvenidaFecha: fechaISO,
    });
  });
}

/** Marca uno o más identificadores de eventos como ya vistos para evitar repeticiones. */
export async function marcarEventosVistos(
  ids: string[],
  base: BaseDatosFocus = db,
): Promise<void> {
  if (ids.length === 0) {
    return;
  }

  await base.transaction('rw', [base.estadoJugador], async () => {
    const actual = await base.estadoJugador.get('principal');
    const existentes = actual?.eventosVistosIds ?? [];
    const combinados = Array.from(new Set([...existentes, ...ids]));

    if (!actual) {
      await base.estadoJugador.add({
        id: 'principal',
        eventosVistosIds: combinados,
      });
      return;
    }

    await base.estadoJugador.update('principal', {
      eventosVistosIds: combinados,
    });
  });
}
