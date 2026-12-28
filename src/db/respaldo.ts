import Dexie from 'dexie';
import { esFechaISOValida, obtenerFechaLocalISO } from '../domain/fechas';
import type { Respaldo } from '../domain/tipos';
import { validarNombreJugador } from '../domain/validacion';
import { type BaseDatosFocus, db } from './baseDatos';

const TAMANO_MAXIMO_RESPALDO_BYTES = 5 * 1024 * 1024;

const TABLAS_RESPALDO = [
  'misiones',
  'expediciones',
  'personajes',
  'libros',
  'registrosLectura',
  'edificios',
  'recursos',
] as const;

const PRIORIDADES_VALIDAS = new Set<string>(['normal', 'del_dia']);
const DIFICULTADES_VALIDAS = new Set<string>(['baja', 'media', 'alta']);
const ESTADOS_MISION_VALIDOS = new Set<string>([
  'pendiente',
  'completada',
  'pospuesta',
]);
const ESTADOS_EXPEDICION_VALIDOS = new Set<string>([
  'activa',
  'completada',
  'interrumpida',
]);
const ROLES_PERSONAJE_VALIDOS = new Set<string>([
  'guia',
  'aventurero',
  'bibliotecaria',
]);
const ESTADOS_LIBRO_VALIDOS = new Set<string>(['leyendo', 'completado']);
const TIPOS_EDIFICIO_VALIDOS = new Set<string>(['biblioteca']);
const ESTADOS_VISUALES_EDIFICIO_VALIDOS = new Set<string>([
  'danada',
  'parcial',
  'recuperada',
]);

const NOMBRES_ERROR_CUOTA = new Set<string>([
  'QuotaExceededError',
  'NS_ERROR_DOM_QUOTA_REACHED',
]);

/** Resumen del uso y cuota estimada de almacenamiento local del navegador. */
export interface DiagnosticoAlmacenamiento {
  disponible: boolean;
  usadoBytes: number;
  cuotaBytes: number;
  porcentajeUsado: number;
}

/** Exporta todas las tablas de la base local a un objeto Respaldo versionado. */
export async function exportarRespaldo(
  base: BaseDatosFocus = db,
): Promise<Respaldo> {
  const [
    misiones,
    expediciones,
    personajes,
    libros,
    registrosLectura,
    edificios,
    recursos,
    estadoJugador,
    progresoCampana,
  ] = await Promise.all([
    base.misiones.toArray(),
    base.expediciones.toArray(),
    base.personajes.toArray(),
    base.libros.toArray(),
    base.registrosLectura.toArray(),
    base.edificios.toArray(),
    base.recursos.toArray(),
    base.estadoJugador.toArray(),
    base.progresoCampana.toArray(),
  ]);

  return {
    version: 1,
    exportadoEn: new Date().toISOString(),
    datos: {
      misiones,
      expediciones,
      personajes,
      libros,
      registrosLectura,
      edificios,
      recursos,
      estadoJugador,
      progresoCampana,
    },
  };
}

function exigirRegistroObjeto(
  registro: unknown,
  tabla: string,
  indice: number,
): Record<string, unknown> {
  if (typeof registro !== 'object' || registro === null || Array.isArray(registro)) {
    throw new Error(
      `El respaldo es inválido: el registro #${indice + 1} de "${tabla}" no es un objeto.`,
    );
  }
  return registro as Record<string, unknown>;
}

function exigirNumeroNoNegativo(
  valor: unknown,
  campo: string,
  tabla: string,
  indice: number,
): void {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) {
    throw new Error(
      `El respaldo es inválido: "${campo}" en "${tabla}" (#${indice + 1}) debe ser un número finito mayor o igual a 0.`,
    );
  }
}

function exigirFechaISORegistro(
  valor: unknown,
  campo: string,
  tabla: string,
  indice: number,
): void {
  if (typeof valor !== 'string' || !esFechaISOValida(valor)) {
    throw new Error(
      `El respaldo es inválido: "${campo}" en "${tabla}" (#${indice + 1}) no es una fecha AAAA-MM-DD válida.`,
    );
  }
}

function exigirTextoNoVacio(
  valor: unknown,
  campo: string,
  tabla: string,
  indice: number,
): void {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new Error(
      `El respaldo es inválido: "${campo}" en "${tabla}" (#${indice + 1}) debe ser un texto no vacío.`,
    );
  }
}

function exigirEnum(
  valor: unknown,
  validos: ReadonlySet<string>,
  campo: string,
  tabla: string,
  indice: number,
): void {
  if (typeof valor !== 'string' || !validos.has(valor)) {
    throw new Error(
      `El respaldo es inválido: "${campo}" en "${tabla}" (#${indice + 1}) tiene un valor no permitido (${String(valor)}).`,
    );
  }
}

function exigirEnteroPositivo(
  valor: unknown,
  campo: string,
  tabla: string,
  indice: number,
): void {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 1) {
    throw new Error(
      `El respaldo es inválido: "${campo}" en "${tabla}" (#${indice + 1}) debe ser un entero mayor o igual a 1.`,
    );
  }
}

/** Valida estructura, versión, enums, tipos, fechas e integridad referencial de un respaldo. */
export function validarRespaldo(respaldo: unknown): asserts respaldo is Respaldo {
  if (typeof respaldo !== 'object' || respaldo === null) {
    throw new Error('El respaldo no tiene un formato de objeto válido.');
  }

  const candidato = respaldo as Record<string, unknown>;
  if (candidato.version !== 1) {
    throw new Error(
      `Versión de respaldo no compatible: se esperaba 1 y se recibió ${String(candidato.version)}.`,
    );
  }

  if (typeof candidato.datos !== 'object' || candidato.datos === null) {
    throw new Error('El respaldo no contiene la sección de datos.');
  }

  const datos = candidato.datos as Record<string, unknown>;
  for (const tabla of TABLAS_RESPALDO) {
    if (!Array.isArray(datos[tabla])) {
      throw new Error(
        `El respaldo es inválido: falta la tabla "${tabla}" o no es una lista.`,
      );
    }
  }

  if (
    datos.estadoJugador !== undefined &&
    !Array.isArray(datos.estadoJugador)
  ) {
    throw new Error(
      'El respaldo es inválido: la tabla "estadoJugador" no es una lista.',
    );
  }

  if (
    datos.progresoCampana !== undefined &&
    !Array.isArray(datos.progresoCampana)
  ) {
    throw new Error(
      'El respaldo es inválido: la tabla "progresoCampana" no es una lista.',
    );
  }

  const misiones = (datos.misiones as unknown[]).map((item, i) => {
    const reg = exigirRegistroObjeto(item, 'misiones', i);
    exigirTextoNoVacio(reg.titulo, 'titulo', 'misiones', i);
    exigirEnum(reg.prioridad, PRIORIDADES_VALIDAS, 'prioridad', 'misiones', i);
    exigirEnum(reg.dificultad, DIFICULTADES_VALIDAS, 'dificultad', 'misiones', i);
    exigirEnum(reg.estado, ESTADOS_MISION_VALIDOS, 'estado', 'misiones', i);
    exigirFechaISORegistro(reg.fecha, 'fecha', 'misiones', i);
    exigirNumeroNoNegativo(reg.creadaEn, 'creadaEn', 'misiones', i);
    if (reg.completadaEn !== undefined) {
      exigirNumeroNoNegativo(reg.completadaEn, 'completadaEn', 'misiones', i);
    }
    return reg;
  });

  const expediciones = (datos.expediciones as unknown[]).map((item, i) => {
    const reg = exigirRegistroObjeto(item, 'expediciones', i);
    exigirTextoNoVacio(reg.actividad, 'actividad', 'expediciones', i);
    exigirEnum(reg.estado, ESTADOS_EXPEDICION_VALIDOS, 'estado', 'expediciones', i);
    if (!Array.isArray(reg.personajesIds)) {
      throw new Error(
        `El respaldo es inválido: "personajesIds" en "expediciones" (#${i + 1}) debe ser una lista de identificadores.`,
      );
    }
    for (const pjId of reg.personajesIds) {
      if (typeof pjId !== 'string' || pjId.trim().length === 0) {
        throw new Error(
          `El respaldo es inválido: "personajesIds" en "expediciones" (#${i + 1}) contiene un identificador no válido.`,
        );
      }
    }
    exigirNumeroNoNegativo(
      reg.duracionPlanificadaMs,
      'duracionPlanificadaMs',
      'expediciones',
      i,
    );
    exigirNumeroNoNegativo(reg.iniciadaEn, 'iniciadaEn', 'expediciones', i);
    if (reg.finalizadaEn !== undefined) {
      exigirNumeroNoNegativo(reg.finalizadaEn, 'finalizadaEn', 'expediciones', i);
    }
    if (reg.duracionRealMs !== undefined) {
      exigirNumeroNoNegativo(reg.duracionRealMs, 'duracionRealMs', 'expediciones', i);
    }
    if (reg.xpGanada !== undefined) {
      exigirNumeroNoNegativo(reg.xpGanada, 'xpGanada', 'expediciones', i);
    }
    if (reg.monedasGanadas !== undefined) {
      exigirNumeroNoNegativo(reg.monedasGanadas, 'monedasGanadas', 'expediciones', i);
    }
    if (reg.materialesGanados !== undefined) {
      exigirNumeroNoNegativo(
        reg.materialesGanados,
        'materialesGanados',
        'expediciones',
        i,
      );
    }
    if (reg.puntosVinculoGanados !== undefined) {
      exigirNumeroNoNegativo(
        reg.puntosVinculoGanados,
        'puntosVinculoGanados',
        'expediciones',
        i,
      );
    }
    return reg;
  });

  const personajes = (datos.personajes as unknown[]).map((item, i) => {
    const reg = exigirRegistroObjeto(item, 'personajes', i);
    exigirTextoNoVacio(reg.id, 'id', 'personajes', i);
    exigirTextoNoVacio(reg.nombre, 'nombre', 'personajes', i);
    exigirEnum(reg.rol, ROLES_PERSONAJE_VALIDOS, 'rol', 'personajes', i);
    exigirNumeroNoNegativo(reg.nivel, 'nivel', 'personajes', i);
    exigirNumeroNoNegativo(reg.xp, 'xp', 'personajes', i);
    if (reg.puntosVinculo !== undefined) {
      exigirNumeroNoNegativo(reg.puntosVinculo, 'puntosVinculo', 'personajes', i);
    }
    if (reg.nivelVinculo !== undefined) {
      exigirNumeroNoNegativo(reg.nivelVinculo, 'nivelVinculo', 'personajes', i);
    }
    return reg;
  });

  const libros = (datos.libros as unknown[]).map((item, i) => {
    const reg = exigirRegistroObjeto(item, 'libros', i);
    exigirTextoNoVacio(reg.titulo, 'titulo', 'libros', i);
    exigirEnum(reg.estado, ESTADOS_LIBRO_VALIDOS, 'estado', 'libros', i);
    if (reg.paginasTotales !== undefined) {
      exigirNumeroNoNegativo(reg.paginasTotales, 'paginasTotales', 'libros', i);
    }
    exigirNumeroNoNegativo(reg.paginaActual, 'paginaActual', 'libros', i);
    exigirNumeroNoNegativo(reg.iniciadoEn, 'iniciadoEn', 'libros', i);
    if (reg.completadoEn !== undefined) {
      exigirNumeroNoNegativo(reg.completadoEn, 'completadoEn', 'libros', i);
    }
    return reg;
  });

  const registrosLectura = (datos.registrosLectura as unknown[]).map((item, i) => {
    const reg = exigirRegistroObjeto(item, 'registrosLectura', i);
    exigirFechaISORegistro(reg.fecha, 'fecha', 'registrosLectura', i);
    exigirNumeroNoNegativo(reg.minutos, 'minutos', 'registrosLectura', i);
    exigirNumeroNoNegativo(reg.paginasLeidas, 'paginasLeidas', 'registrosLectura', i);
    if (reg.creadoEn !== undefined) {
      exigirNumeroNoNegativo(reg.creadoEn, 'creadoEn', 'registrosLectura', i);
    }
    return reg;
  });

  (datos.edificios as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'edificios', i);
    exigirTextoNoVacio(reg.id, 'id', 'edificios', i);
    exigirEnum(reg.tipo, TIPOS_EDIFICIO_VALIDOS, 'tipo', 'edificios', i);
    exigirEnum(
      reg.estadoVisual,
      ESTADOS_VISUALES_EDIFICIO_VALIDOS,
      'estadoVisual',
      'edificios',
      i,
    );
    if (reg.minutosTotales !== undefined) {
      exigirNumeroNoNegativo(reg.minutosTotales, 'minutosTotales', 'edificios', i);
    }
    if (reg.librosCompletados !== undefined) {
      exigirNumeroNoNegativo(
        reg.librosCompletados,
        'librosCompletados',
        'edificios',
        i,
      );
    }
    if (reg.xp !== undefined) {
      exigirNumeroNoNegativo(reg.xp, 'xp', 'edificios', i);
    }
  });

  (datos.recursos as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'recursos', i);
    exigirTextoNoVacio(reg.id, 'id', 'recursos', i);
    exigirNumeroNoNegativo(reg.monedas, 'monedas', 'recursos', i);
    exigirNumeroNoNegativo(reg.materiales, 'materiales', 'recursos', i);
  });

  if (Array.isArray(datos.estadoJugador)) {
    (datos.estadoJugador as unknown[]).forEach((item, i) => {
      const reg = exigirRegistroObjeto(item, 'estadoJugador', i);
      exigirTextoNoVacio(reg.id, 'id', 'estadoJugador', i);
      if (reg.nombreJugador !== undefined) {
        if (typeof reg.nombreJugador !== 'string') {
          throw new Error(
            `El respaldo es inválido: "nombreJugador" en "estadoJugador" (#${i + 1}) debe ser un texto válido.`,
          );
        }
        const validacionNombre = validarNombreJugador(reg.nombreJugador);
        if (!validacionNombre.ok) {
          throw new Error(
            `El respaldo es inválido: "nombreJugador" en "estadoJugador" (#${i + 1}) no es válido: ${validacionNombre.error}`,
          );
        }
      }
      if (reg.ultimaBienvenidaFecha !== undefined) {
        exigirFechaISORegistro(
          reg.ultimaBienvenidaFecha,
          'ultimaBienvenidaFecha',
          'estadoJugador',
          i,
        );
      }
      if (reg.ultimaVisitaBibliotecaFecha !== undefined) {
        exigirFechaISORegistro(
          reg.ultimaVisitaBibliotecaFecha,
          'ultimaVisitaBibliotecaFecha',
          'estadoJugador',
          i,
        );
      }
      if (reg.eventosVistosIds !== undefined) {
        if (
          !Array.isArray(reg.eventosVistosIds) ||
          !reg.eventosVistosIds.every((ev) => typeof ev === 'string')
        ) {
          throw new Error(
            `El respaldo es inválido: "eventosVistosIds" en "estadoJugador" (#${i + 1}) debe ser una lista de textos.`,
          );
        }
      }
    });
  }

  if (Array.isArray(datos.progresoCampana)) {
    (datos.progresoCampana as unknown[]).forEach((item, i) => {
      const reg = exigirRegistroObjeto(item, 'progresoCampana', i);
      exigirTextoNoVacio(reg.nivelId, 'nivelId', 'progresoCampana', i);
      if (typeof reg.superado !== 'boolean') {
        throw new Error(
          `El respaldo es inválido: "superado" en "progresoCampana" (#${i + 1}) debe ser booleano.`,
        );
      }
      exigirNumeroNoNegativo(reg.intentos, 'intentos', 'progresoCampana', i);
      if (!Number.isInteger(reg.intentos)) {
        throw new Error(
          `El respaldo es inválido: "intentos" en "progresoCampana" (#${i + 1}) debe ser un número entero.`,
        );
      }
      if (reg.primeraVictoriaEn !== undefined) {
        exigirNumeroNoNegativo(
          reg.primeraVictoriaEn,
          'primeraVictoriaEn',
          'progresoCampana',
          i,
        );
      }
    });
  }

  // Validación de integridad referencial después de validar cada registro individual.
  const idsMisiones = new Set<number>();
  for (const mision of misiones) {
    if (
      typeof mision.id === 'number' &&
      Number.isInteger(mision.id) &&
      mision.id >= 1
    ) {
      idsMisiones.add(mision.id);
    }
  }

  const idsPersonajes = new Set<string>();
  for (const personaje of personajes) {
    idsPersonajes.add(personaje.id as string);
  }

  const idsLibros = new Set<number>();
  for (const libro of libros) {
    if (
      typeof libro.id === 'number' &&
      Number.isInteger(libro.id) &&
      libro.id >= 1
    ) {
      idsLibros.add(libro.id);
    }
  }

  registrosLectura.forEach((reg, i) => {
    exigirEnteroPositivo(reg.libroId, 'libroId', 'registrosLectura', i);
    if (!idsLibros.has(reg.libroId as number)) {
      throw new Error(
        `El respaldo es inválido: "libroId" (${String(reg.libroId)}) en "registrosLectura" (#${i + 1}) no existe en "libros".`,
      );
    }
  });

  expediciones.forEach((reg, i) => {
    for (const pjId of reg.personajesIds as string[]) {
      if (!idsPersonajes.has(pjId)) {
        throw new Error(
          `El respaldo es inválido: el personaje "${pjId}" en "expediciones" (#${i + 1}) no existe en "personajes".`,
        );
      }
    }
    if (reg.misionId !== undefined) {
      exigirEnteroPositivo(reg.misionId, 'misionId', 'expediciones', i);
      if (!idsMisiones.has(reg.misionId as number)) {
        throw new Error(
          `El respaldo es inválido: "misionId" (${String(reg.misionId)}) en "expediciones" (#${i + 1}) no existe en "misiones".`,
        );
      }
    }
  });
}

/**
 * Reemplaza por completo los datos locales con el contenido del respaldo.
 * Toda la operación se ejecuta dentro de una única transacción de lectura/escritura.
 */
export async function importarRespaldo(
  respaldo: Respaldo,
  base: BaseDatosFocus = db,
): Promise<void> {
  validarRespaldo(respaldo);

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

      await Promise.all([
        base.misiones.bulkPut(respaldo.datos.misiones),
        base.expediciones.bulkPut(respaldo.datos.expediciones),
        base.personajes.bulkPut(respaldo.datos.personajes),
        base.libros.bulkPut(respaldo.datos.libros),
        base.registrosLectura.bulkPut(respaldo.datos.registrosLectura),
        base.edificios.bulkPut(respaldo.datos.edificios),
        base.recursos.bulkPut(respaldo.datos.recursos),
        base.estadoJugador.bulkPut(respaldo.datos.estadoJugador ?? []),
        base.progresoCampana.bulkPut(respaldo.datos.progresoCampana ?? []),
      ]);
    },
  );
}

/** Lee y valida un archivo JSON de respaldo seleccionado por el usuario. */
export async function leerArchivoRespaldo(archivo: File): Promise<Respaldo> {
  if (archivo.size > TAMANO_MAXIMO_RESPALDO_BYTES) {
    throw new Error(
      'El archivo de respaldo supera el tamaño máximo permitido de 5 MB.',
    );
  }

  let texto: string;
  try {
    texto = await archivo.text();
  } catch {
    throw new Error('No se pudo leer el archivo de respaldo seleccionado.');
  }

  let parseado: unknown;
  try {
    parseado = JSON.parse(texto);
  } catch {
    throw new Error('El archivo seleccionado no contiene un JSON válido.');
  }

  validarRespaldo(parseado);
  return parseado;
}

/** Genera y descarga en el navegador un archivo JSON con el respaldo actual. */
export async function descargarRespaldo(
  base: BaseDatosFocus = db,
): Promise<void> {
  const respaldo = await exportarRespaldo(base);
  const fecha = obtenerFechaLocalISO();
  const nombreArchivo = `focus-rpg-respaldo-${fecha}.json`;
  const contenido = JSON.stringify(respaldo, null, 2);
  const blob = new Blob([contenido], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  try {
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Detecta errores de cuota agotada del navegador o de Dexie (incluso envueltos en `inner`). */
export function esErrorCuotaAlmacenamiento(error: unknown): boolean {
  const visitados = new Set<object>();
  let actual: unknown = error;

  while (typeof actual === 'object' && actual !== null) {
    if (visitados.has(actual)) {
      break;
    }
    visitados.add(actual);

    if (actual instanceof Dexie.QuotaExceededError) {
      return true;
    }

    const candidato = actual as { name?: unknown; inner?: unknown };
    if (
      typeof candidato.name === 'string' &&
      NOMBRES_ERROR_CUOTA.has(candidato.name)
    ) {
      return true;
    }

    actual = candidato.inner;
  }

  return false;
}

/** Formatea errores de persistencia dando una recomendación clara si se agotó la cuota local. */
export function formatearErrorAlmacenamiento(
  error: unknown,
  mensajeRespaldo: string,
): string {
  if (esErrorCuotaAlmacenamiento(error)) {
    return 'No hay espacio suficiente en el almacenamiento local del navegador. Exportá un respaldo JSON para resguardar tus datos o reducí el tamaño de las portadas guardadas.';
  }
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  return mensajeRespaldo;
}

/** Obtiene el diagnóstico estimado de uso y cuota de almacenamiento del navegador. */
export async function obtenerDiagnosticoAlmacenamiento(): Promise<DiagnosticoAlmacenamiento> {
  const noDisponible: DiagnosticoAlmacenamiento = {
    disponible: false,
    usadoBytes: 0,
    cuotaBytes: 0,
    porcentajeUsado: 0,
  };

  if (
    typeof navigator === 'undefined' ||
    typeof navigator.storage?.estimate !== 'function'
  ) {
    return noDisponible;
  }

  try {
    const estimacion = await navigator.storage.estimate();
    const usadoBytes =
      typeof estimacion.usage === 'number' &&
      Number.isFinite(estimacion.usage) &&
      estimacion.usage >= 0
        ? estimacion.usage
        : 0;
    const cuotaBytes =
      typeof estimacion.quota === 'number' &&
      Number.isFinite(estimacion.quota) &&
      estimacion.quota >= 0
        ? estimacion.quota
        : 0;
    const porcentajeUsado =
      cuotaBytes > 0
        ? Math.min(100, Math.round((usadoBytes / cuotaBytes) * 1000) / 10)
        : 0;

    return {
      disponible: true,
      usadoBytes,
      cuotaBytes,
      porcentajeUsado,
    };
  } catch {
    return noDisponible;
  }
}

/** Formatea una cantidad de bytes en B, KB o MB con coma decimal en español. */
export function formatearTamanoBytes(bytes: number): string {
  const seguro = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (seguro < 1024) {
    return `${Math.round(seguro)} B`;
  }
  const kb = seguro / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1).replace('.', ',')} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}
