import balance from '../content/balance.json';
import campanaContenido from '../content/campana.json';
import { calcularEstadoBiblioteca } from '../domain/biblioteca';
import type { NivelCampana } from '../domain/combate';
import {
  esFechaISOValida,
  obtenerFechaLocalISO,
  sumarDiasFechaISO,
} from '../domain/fechas';
import {
  LIMITES_TEXTO,
  validarNombreJugador,
  validarNumeroCampo,
  validarTextoCampo,
} from '../domain/validacion';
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
  Personaje,
  Prioridad,
  Recursos,
  RegistroLectura,
} from '../domain/tipos';
import { type BaseDatosFocus, db, inicializarBaseDatos } from './baseDatos';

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

/** Resultado transaccional al registrar el cierre de un combate de campaña. */
export interface ResultadoRegistroCombateCampana {
  primeraVictoria: boolean;
  yaSuperado: boolean;
  monedasGanadas: number;
  materialesGanados: number;
  puntosVinculoGanados: number;
  intentos: number;
  subidasVinculo: CambioVinculoPersonaje[];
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
  const paginasTotales = registros.reduce(
    (acum, registro) => acum + Math.max(0, registro.paginasLeidas),
    0,
  );
  const librosCompletados = libros.filter(
    (libro) => libro.estado === 'completado',
  ).length;
  const nuevoEstado = calcularEstadoBiblioteca(
    minutosTotales,
    librosCompletados,
    balance.biblioteca,
    paginasTotales,
  );
  const estadoAnterior = bibliotecaActual?.estadoVisual ?? 'danada';

  await base.edificios.put({
    id: 'biblioteca',
    tipo: 'biblioteca',
    minutosTotales,
    librosCompletados,
    estadoVisual: nuevoEstado.estadoVisual,
    xp: nuevoEstado.xpBiblioteca,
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

function exigirFechaISOValida(fecha: string, contexto: string): string {
  if (!esFechaISOValida(fecha)) {
    throw new Error(
      `La fecha de ${contexto} no tiene un formato AAAA-MM-DD válido.`,
    );
  }
  return fecha;
}

function exigirTextoValido(
  valor: string,
  opciones: { max: number; etiqueta: string; requerido?: boolean },
): string {
  const res = validarTextoCampo(valor, opciones);
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.valorLimpio;
}

function exigirNumeroValido(
  valor: number,
  opciones: { min: number; max?: number; entero?: boolean; etiqueta: string },
): number {
  const res = validarNumeroCampo(valor, opciones);
  if (!res.ok || res.numero === undefined) {
    throw new Error(res.error);
  }
  return res.numero;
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
  const titulo = exigirTextoValido(datos.titulo, {
    max: LIMITES_TEXTO.tituloMision,
    etiqueta: 'título de la misión',
    requerido: true,
  });
  const fecha = exigirFechaISOValida(
    datos.fecha ?? obtenerFechaLocalISO(),
    'la misión',
  );

  const id = await base.misiones.add({
    titulo,
    prioridad: datos.prioridad,
    dificultad: datos.dificultad,
    fecha,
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
  await base.transaction('rw', [base.misiones], async () => {
    const existente = await base.misiones.get(id);
    if (!existente) {
      throw new Error('No se encontró la misión solicitada.');
    }
    if (existente.estado === 'completada') {
      throw new Error(
        'No se puede editar una misión completada porque sus recompensas ya fueron acreditadas.',
      );
    }

    const actualizacion: Partial<Mision> = {};
    if (cambios.titulo !== undefined) {
      actualizacion.titulo = exigirTextoValido(cambios.titulo, {
        max: LIMITES_TEXTO.tituloMision,
        etiqueta: 'título de la misión',
        requerido: true,
      });
    }
    if (cambios.prioridad !== undefined) {
      actualizacion.prioridad = cambios.prioridad;
    }
    if (cambios.dificultad !== undefined) {
      actualizacion.dificultad = cambios.dificultad;
    }
    if (cambios.fecha !== undefined) {
      actualizacion.fecha = exigirFechaISOValida(cambios.fecha, 'la misión');
    }

    await base.misiones.update(id, actualizacion);
  });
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
  const fechaValida = exigirFechaISOValida(fechaHoyISO, 'reactivación');

  const existente = await base.misiones.get(id);
  if (!existente) {
    throw new Error('No se encontró la misión solicitada.');
  }
  if (existente.estado === 'completada') {
    return;
  }

  await base.misiones.update(id, {
    fecha: fechaValida,
    estado: 'pendiente',
  });
}

/** Crea múltiples misiones diarias en una única transacción atómica. */
export async function crearMisionesEnLote(
  misiones: {
    titulo: string;
    prioridad: Prioridad;
    dificultad: Dificultad;
    fecha?: string;
  }[],
  base: BaseDatosFocus = db,
): Promise<number[]> {
  if (misiones.length === 0) {
    throw new Error('Indicá al menos una misión para crear en lote.');
  }

  const ahora = Date.now();
  const fechaPorDefecto = obtenerFechaLocalISO(new Date(ahora));
  const preparadas: Omit<Mision, 'id'>[] = misiones.map((datos) => ({
    titulo: exigirTextoValido(datos.titulo, {
      max: LIMITES_TEXTO.tituloMision,
      etiqueta: 'título de la misión',
      requerido: true,
    }),
    prioridad: datos.prioridad,
    dificultad: datos.dificultad,
    fecha: exigirFechaISOValida(datos.fecha ?? fechaPorDefecto, 'la misión'),
    estado: 'pendiente',
    creadaEn: ahora,
  }));

  return base.transaction('rw', [base.misiones], async () => {
    const ids: number[] = [];
    for (const mision of preparadas) {
      const id = await base.misiones.add(mision);
      ids.push(id!);
    }
    return ids;
  });
}

/** Elimina una misión de la base local si no fue completada y desasocia sus expediciones. */
export async function eliminarMision(
  id: number,
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction('rw', [base.misiones, base.expediciones], async () => {
    const existente = await base.misiones.get(id);
    if (!existente) {
      return;
    }
    if (existente.estado === 'completada') {
      throw new Error(
        'No se puede eliminar una misión completada para preservar la coherencia con las recompensas acreditadas.',
      );
    }

    const expedicionesAsociadas = await base.expediciones
      .filter((expedicion) => expedicion.misionId === id)
      .toArray();
    for (const expedicion of expedicionesAsociadas) {
      if (expedicion.id !== undefined) {
        await base.expediciones.update(expedicion.id, { misionId: undefined });
      }
    }

    await base.misiones.delete(id);
  });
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
  const actividad = exigirTextoValido(datos.actividad, {
    max: LIMITES_TEXTO.actividadExpedicion,
    etiqueta: 'actividad de la expedición',
    requerido: true,
  });

  const duracionPlanificadaMin = exigirNumeroValido(
    datos.duracionPlanificadaMin,
    {
      min: 1,
      max: 720,
      entero: true,
      etiqueta: 'duración planificada',
    },
  );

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
        duracionPlanificadaMs: duracionPlanificadaMin * 60_000,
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
    paginasTotales: number;
    capituloActual?: string;
    portada?: string;
  },
  base: BaseDatosFocus = db,
): Promise<number> {
  const titulo = exigirTextoValido(datos.titulo, {
    max: LIMITES_TEXTO.tituloLibro,
    etiqueta: 'título del libro',
    requerido: true,
  });

  const autor =
    datos.autor !== undefined
      ? exigirTextoValido(datos.autor, {
          max: LIMITES_TEXTO.autorLibro,
          etiqueta: 'autor',
        }) || undefined
      : undefined;

  if (datos.paginasTotales === undefined || datos.paginasTotales === null) {
    throw new Error('Indicá las páginas totales del libro.');
  }

  const paginasTotales = exigirNumeroValido(datos.paginasTotales, {
    min: 1,
    entero: true,
    etiqueta: 'páginas totales',
  });

  const capituloActual =
    datos.capituloActual !== undefined
      ? exigirTextoValido(datos.capituloActual, {
          max: LIMITES_TEXTO.capitulo,
          etiqueta: 'capítulo actual',
        }) || undefined
      : undefined;

  const portada =
    datos.portada !== undefined
      ? exigirTextoValido(datos.portada, {
          max: LIMITES_TEXTO.urlPortada,
          etiqueta: 'portada',
        }) || undefined
      : undefined;

  const id = await base.libros.add({
    titulo,
    autor,
    paginasTotales,
    paginaActual: 0,
    capituloActual,
    portada,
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
    actualizacion.titulo = exigirTextoValido(cambios.titulo, {
      max: LIMITES_TEXTO.tituloLibro,
      etiqueta: 'título del libro',
      requerido: true,
    });
  }

  if ('autor' in cambios) {
    actualizacion.autor =
      cambios.autor !== undefined
        ? exigirTextoValido(cambios.autor, {
            max: LIMITES_TEXTO.autorLibro,
            etiqueta: 'autor',
          }) || undefined
        : undefined;
  }

  if ('paginasTotales' in cambios) {
    actualizacion.paginasTotales =
      cambios.paginasTotales !== undefined
        ? exigirNumeroValido(cambios.paginasTotales, {
            min: 1,
            entero: true,
            etiqueta: 'páginas totales',
          })
        : undefined;
  }

  if ('paginaActual' in cambios && cambios.paginaActual !== undefined) {
    actualizacion.paginaActual = exigirNumeroValido(cambios.paginaActual, {
      min: 0,
      entero: true,
      etiqueta: 'página actual',
    });
  }

  const topePaginas =
    'paginasTotales' in actualizacion
      ? actualizacion.paginasTotales
      : existente.paginasTotales;
  if (topePaginas !== undefined) {
    const paginaResultante =
      actualizacion.paginaActual ?? existente.paginaActual;
    if (paginaResultante > topePaginas) {
      throw new Error(
        'La página actual no puede superar el total de páginas del libro.',
      );
    }
  }

  if ('capituloActual' in cambios) {
    actualizacion.capituloActual =
      cambios.capituloActual !== undefined
        ? exigirTextoValido(cambios.capituloActual, {
            max: LIMITES_TEXTO.capitulo,
            etiqueta: 'capítulo actual',
          }) || undefined
        : undefined;
  }

  if ('portada' in cambios) {
    actualizacion.portada =
      cambios.portada !== undefined
        ? exigirTextoValido(cambios.portada, {
            max: LIMITES_TEXTO.urlPortada,
            etiqueta: 'portada',
          }) || undefined
        : undefined;
  }

  if ('notaFinal' in cambios) {
    actualizacion.notaFinal =
      cambios.notaFinal !== undefined
        ? exigirTextoValido(cambios.notaFinal, {
            max: LIMITES_TEXTO.notaFinal,
            etiqueta: 'nota final',
          }) || undefined
        : undefined;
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
  const minutos = exigirNumeroValido(datos.minutos, {
    min: 1,
    entero: true,
    etiqueta: 'minutos de lectura',
  });
  const paginasLeidas = exigirNumeroValido(datos.paginasLeidas, {
    min: 0,
    entero: true,
    etiqueta: 'páginas leídas',
  });
  const fecha = exigirFechaISOValida(
    datos.fecha ?? obtenerFechaLocalISO(),
    'la sesión de lectura',
  );
  const capitulo =
    datos.capitulo !== undefined
      ? exigirTextoValido(datos.capitulo, {
          max: LIMITES_TEXTO.capitulo,
          etiqueta: 'capítulo',
        }) || undefined
      : undefined;
  const reflexion =
    datos.reflexion !== undefined
      ? exigirTextoValido(datos.reflexion, {
          max: LIMITES_TEXTO.reflexionSesion,
          etiqueta: 'reflexión',
        }) || undefined
      : undefined;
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
        fecha,
        minutos,
        paginasLeidas,
        capitulo,
        reflexion,
        creadoEn: Date.now(),
      });

      const paginaCalculada = Math.max(0, libro.paginaActual + paginasLeidas);
      const paginaActual =
        libro.paginasTotales !== undefined
          ? Math.min(paginaCalculada, libro.paginasTotales)
          : paginaCalculada;

      await base.libros.update(datos.libroId, {
        paginaActual,
        ...(datos.capitulo !== undefined ? { capituloActual: capitulo } : {}),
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
        actualizacion.fecha = exigirFechaISOValida(
          cambios.fecha,
          'la sesión de lectura',
        );
      }
      if (cambios.minutos !== undefined) {
        actualizacion.minutos = exigirNumeroValido(cambios.minutos, {
          min: 1,
          entero: true,
          etiqueta: 'minutos de lectura',
        });
      }

      let deltaPaginas = 0;
      if (cambios.paginasLeidas !== undefined) {
        const nuevasPaginas = exigirNumeroValido(cambios.paginasLeidas, {
          min: 0,
          entero: true,
          etiqueta: 'páginas leídas',
        });
        deltaPaginas = nuevasPaginas - anterior.paginasLeidas;
        actualizacion.paginasLeidas = nuevasPaginas;
      }

      if ('capitulo' in cambios) {
        actualizacion.capitulo =
          cambios.capitulo !== undefined
            ? exigirTextoValido(cambios.capitulo, {
                max: LIMITES_TEXTO.capitulo,
                etiqueta: 'capítulo',
              }) || undefined
            : undefined;
      }
      if ('reflexion' in cambios) {
        actualizacion.reflexion =
          cambios.reflexion !== undefined
            ? exigirTextoValido(cambios.reflexion, {
                max: LIMITES_TEXTO.reflexionSesion,
                etiqueta: 'reflexión',
              }) || undefined
            : undefined;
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
  const notaFinalLimpia =
    notaFinal !== undefined
      ? exigirTextoValido(notaFinal, {
          max: LIMITES_TEXTO.notaFinal,
          etiqueta: 'nota final',
        }) || undefined
      : undefined;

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
        ...(notaFinal !== undefined ? { notaFinal: notaFinalLimpia } : {}),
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
  const fechaValida = exigirFechaISOValida(fechaISO, 'la bienvenida diaria');

  await base.transaction('rw', [base.estadoJugador], async () => {
    const actual = await base.estadoJugador.get('principal');
    if (!actual) {
      await base.estadoJugador.add({
        id: 'principal',
        ultimaBienvenidaFecha: fechaValida,
        eventosVistosIds: [],
      });
      return;
    }

    await base.estadoJugador.update('principal', {
      ultimaBienvenidaFecha: fechaValida,
    });
  });
}

/** Registra que el saludo diario de la Biblioteca ya se mostró en la fecha local indicada (DEC-10). */
export async function registrarVisitaBibliotecaDiaria(
  fechaISO = obtenerFechaLocalISO(),
  base: BaseDatosFocus = db,
): Promise<void> {
  const fechaValida = exigirFechaISOValida(
    fechaISO,
    'la visita diaria a la biblioteca',
  );

  await base.transaction('rw', [base.estadoJugador], async () => {
    const actual = await base.estadoJugador.get('principal');
    if (!actual) {
      await base.estadoJugador.add({
        id: 'principal',
        ultimaVisitaBibliotecaFecha: fechaValida,
        eventosVistosIds: [],
      });
      return;
    }

    await base.estadoJugador.update('principal', {
      ultimaVisitaBibliotecaFecha: fechaValida,
    });
  });
}

/**
 * Registra el resultado de un combate de campaña de forma atómica.
 * Incrementa intentos y acredita monedas, materiales y vínculo únicamente en la primera victoria
 * (sin otorgar XP).
 */
export async function registrarResultadoCombateCampana(
  datos: {
    nivelId: string;
    personajesIds: string[];
    victoria: boolean;
  },
  base: BaseDatosFocus = db,
): Promise<ResultadoRegistroCombateCampana> {
  const nivel = (campanaContenido as NivelCampana[]).find(
    (item) => item.id === datos.nivelId,
  );
  if (!nivel) {
    throw new Error(`No se encontró el nivel de campaña "${datos.nivelId}".`);
  }

  const maxParty = balance.combate.maxParty;
  const participantesUnicos = Array.from(new Set(datos.personajesIds));
  if (participantesUnicos.length !== datos.personajesIds.length) {
    throw new Error(
      'No se pueden repetir personajes en el mismo equipo de combate.',
    );
  }
  if (participantesUnicos.length < 1 || participantesUnicos.length > maxParty) {
    throw new Error(
      `Seleccioná entre 1 y ${maxParty} aventureros para combatir.`,
    );
  }

  return base.transaction(
    'rw',
    [base.progresoCampana, base.recursos, base.personajes],
    async () => {
      const personajesParticipantes: Personaje[] = [];
      for (const idPersonaje of participantesUnicos) {
        const pj = await base.personajes.get(idPersonaje);
        if (!pj) {
          throw new Error(
            `No se encontró el personaje participante "${idPersonaje}".`,
          );
        }
        if (pj.rol !== 'aventurero') {
          throw new Error(
            `Solo los aventureros pueden combatir en campaña ("${pj.nombre}" cumple el rol ${pj.rol}).`,
          );
        }
        personajesParticipantes.push(pj);
      }

      const progresoPrevio = await base.progresoCampana.get(nivel.id);
      const yaSuperado = Boolean(progresoPrevio?.superado);
      const intentos = (progresoPrevio?.intentos ?? 0) + 1;
      const primeraVictoria = datos.victoria && !yaSuperado;

      await base.progresoCampana.put({
        nivelId: nivel.id,
        superado: yaSuperado || datos.victoria,
        primeraVictoriaEn: primeraVictoria
          ? Date.now()
          : progresoPrevio?.primeraVictoriaEn,
        intentos,
      });

      if (!primeraVictoria) {
        return {
          primeraVictoria: false,
          yaSuperado,
          monedasGanadas: 0,
          materialesGanados: 0,
          puntosVinculoGanados: 0,
          intentos,
          subidasVinculo: [],
        };
      }

      const { monedas, materiales, puntosVinculo } =
        nivel.recompensaPrimeraVictoria;

      const recursos = await obtenerRecursosPrincipales(base);
      await base.recursos.update('principal', {
        monedas: recursos.monedas + monedas,
        materiales: recursos.materiales + materiales,
      });

      const subidasVinculo: CambioVinculoPersonaje[] = [];
      for (const pj of personajesParticipantes) {
        const resultadoVinculo = aplicarVinculo(pj, puntosVinculo);
        await base.personajes.update(pj.id, {
          puntosVinculo: resultadoVinculo.puntosVinculo,
          nivelVinculo: resultadoVinculo.nivelVinculo,
        });

        if (resultadoVinculo.nivelesVinculoSubidos > 0) {
          subidasVinculo.push({
            id: pj.id,
            nombre: pj.nombre,
            nivelAnterior: pj.nivelVinculo,
            nivelNuevo: resultadoVinculo.nivelVinculo,
            nivelesVinculoSubidos: resultadoVinculo.nivelesVinculoSubidos,
            puntosGanados: puntosVinculo,
          });
        }
      }

      return {
        primeraVictoria: true,
        yaSuperado: false,
        monedasGanadas: monedas,
        materialesGanados: materiales,
        puntosVinculoGanados: puntosVinculo,
        intentos,
        subidasVinculo,
      };
    },
  );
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

/**
 * Registra o actualiza el nombre local del protagonista conservando `ultimaBienvenidaFecha`
 * y `eventosVistosIds` existentes (OPEN-22, T-28).
 */
export async function guardarNombreJugador(
  nombre: string,
  base: BaseDatosFocus = db,
): Promise<string> {
  const validacion = validarNombreJugador(nombre);
  if (!validacion.ok) {
    throw new Error(validacion.error);
  }

  await base.transaction('rw', [base.estadoJugador], async () => {
    const actual = await base.estadoJugador.get('principal');
    if (!actual) {
      await base.estadoJugador.add({
        id: 'principal',
        nombreJugador: validacion.valorLimpio,
        eventosVistosIds: [],
      });
      return;
    }

    await base.estadoJugador.update('principal', {
      nombreJugador: validacion.valorLimpio,
    });
  });

  return validacion.valorLimpio;
}

/**
 * Elimina todos los datos locales de usuario y restaura el estado inicial idempotente.
 * La carga inicial corre después de cerrar la transacción de limpieza para evitar conflictos de scope en Dexie.
 */
export async function reiniciarDatosLocales(
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction(
    'rw',
    [
      base.misiones,
      base.expediciones,
      base.personajes,
      base.libros,
      base.registrosLectura,
      base.edificios,
      base.recursos,
      base.estadoJugador,
      base.progresoCampana,
    ],
    async () => {
      await Promise.all([
        base.misiones.clear(),
        base.expediciones.clear(),
        base.personajes.clear(),
        base.libros.clear(),
        base.registrosLectura.clear(),
        base.edificios.clear(),
        base.recursos.clear(),
        base.estadoJugador.clear(),
        base.progresoCampana.clear(),
      ]);
    },
  );

  await inicializarBaseDatos(base);
}
