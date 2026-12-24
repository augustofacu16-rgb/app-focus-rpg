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
  ] = await Promise.all([
    base.misiones.toArray(),
    base.expediciones.toArray(),
    base.personajes.toArray(),
    base.libros.toArray(),
    base.registrosLectura.toArray(),
    base.edificios.toArray(),
    base.recursos.toArray(),
    base.estadoJugador.toArray(),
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

/** Valida la estructura básica, versión, números y fechas de un respaldo antes de importarlo. */
function validarRespaldo(respaldo: unknown): asserts respaldo is Respaldo {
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

  (datos.misiones as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'misiones', i);
    exigirFechaISORegistro(reg.fecha, 'fecha', 'misiones', i);
  });

  (datos.expediciones as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'expediciones', i);
    exigirNumeroNoNegativo(
      reg.duracionPlanificadaMs,
      'duracionPlanificadaMs',
      'expediciones',
      i,
    );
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
  });

  (datos.personajes as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'personajes', i);
    exigirNumeroNoNegativo(reg.nivel, 'nivel', 'personajes', i);
    exigirNumeroNoNegativo(reg.xp, 'xp', 'personajes', i);
    if (reg.puntosVinculo !== undefined) {
      exigirNumeroNoNegativo(reg.puntosVinculo, 'puntosVinculo', 'personajes', i);
    }
    if (reg.nivelVinculo !== undefined) {
      exigirNumeroNoNegativo(reg.nivelVinculo, 'nivelVinculo', 'personajes', i);
    }
  });

  (datos.libros as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'libros', i);
    if (reg.paginasTotales !== undefined) {
      exigirNumeroNoNegativo(reg.paginasTotales, 'paginasTotales', 'libros', i);
    }
    exigirNumeroNoNegativo(reg.paginaActual, 'paginaActual', 'libros', i);
  });

  (datos.registrosLectura as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'registrosLectura', i);
    exigirFechaISORegistro(reg.fecha, 'fecha', 'registrosLectura', i);
    exigirNumeroNoNegativo(reg.minutos, 'minutos', 'registrosLectura', i);
    exigirNumeroNoNegativo(reg.paginasLeidas, 'paginasLeidas', 'registrosLectura', i);
  });

  (datos.edificios as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'edificios', i);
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
  });

  (datos.recursos as unknown[]).forEach((item, i) => {
    const reg = exigirRegistroObjeto(item, 'recursos', i);
    exigirNumeroNoNegativo(reg.monedas, 'monedas', 'recursos', i);
    exigirNumeroNoNegativo(reg.materiales, 'materiales', 'recursos', i);
  });

  if (Array.isArray(datos.estadoJugador)) {
    (datos.estadoJugador as unknown[]).forEach((item, i) => {
      const reg = exigirRegistroObjeto(item, 'estadoJugador', i);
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
    });
  }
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
