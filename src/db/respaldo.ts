import { obtenerFechaLocalISO } from '../domain/fechas';
import type { Respaldo } from '../domain/tipos';
import { type BaseDatosFocus, db } from './baseDatos';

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

/** Valida la estructura básica y la versión de un respaldo antes de importarlo. */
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
