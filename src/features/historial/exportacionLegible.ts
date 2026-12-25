import {
  type EventoHistorial,
  calcularResumenPeriodo,
  formatearDuracionMinutos,
  formatearFechaHistorial,
} from './eventosHistorial';
import type { Libro } from '../../domain/tipos';

const ENCABEZADOS_CSV = [
  'Fecha',
  'Tipo',
  'Estado',
  'Título',
  'Detalle',
  'Duración (min)',
  'Recompensas',
  'Reflexión',
] as const;

/** Escapa un campo de texto siguiendo RFC 4180 (comas, comillas y saltos de línea). */
export function escaparCampoCSV(valor: string): string {
  if (
    valor.includes(',') ||
    valor.includes('"') ||
    valor.includes('\n') ||
    valor.includes('\r')
  ) {
    return `"${valor.replaceAll('"', '""')}"`;
  }
  return valor;
}

/** Genera una tabla CSV con BOM UTF-8 y saltos de línea CRLF para compatibilidad con Excel y LibreOffice. */
export function generarHistorialCSV(
  eventos: readonly EventoHistorial[],
): string {
  const lineas: string[] = [ENCABEZADOS_CSV.join(',')];

  for (const evento of eventos) {
    const fila = [
      formatearFechaHistorial(evento.fechaISO),
      evento.etiquetaTipo,
      evento.estadoEtiqueta,
      evento.titulo,
      evento.subtitulo ?? '',
      evento.duracionMin !== undefined ? String(evento.duracionMin) : '',
      evento.recompensas.join('; '),
      evento.reflexion ?? '',
    ].map((campo) => escaparCampoCSV(campo));

    lineas.push(fila.join(','));
  }

  return `\uFEFF${lineas.join('\r\n')}`;
}

/** Genera un diario legible en Markdown con resumen, libros completados, reflexiones y línea de tiempo. */
export function generarDiarioMarkdown(params: {
  eventos: readonly EventoHistorial[];
  libros: readonly Libro[];
  nombreJugador?: string;
  etiquetaPeriodo: string;
  generadoEnISO: string;
}): string {
  const resumen = calcularResumenPeriodo(params.eventos);
  const librosCompletados = params.libros
    .filter((libro) => libro.estado === 'completado')
    .toSorted((a, b) => (b.completadoEn ?? 0) - (a.completadoEn ?? 0));

  const reflexiones = params.eventos
    .filter((evento) => Boolean(evento.reflexion?.trim()))
    .toSorted((a, b) => {
      if (a.fechaISO !== b.fechaISO) {
        return a.fechaISO.localeCompare(b.fechaISO);
      }
      return a.ordenTiempo - b.ordenTiempo;
    });

  const lineas: string[] = ['# Diario de Focus RPG', ''];

  const protagonista = params.nombreJugador?.trim();
  if (protagonista) {
    lineas.push(`- **Protagonista:** ${protagonista}`);
  }
  lineas.push(`- **Período:** ${params.etiquetaPeriodo}`);
  lineas.push(
    `- **Generado el:** ${formatearFechaHistorial(params.generadoEnISO)}`,
  );
  lineas.push('');

  lineas.push('## Resumen de logros', '');
  lineas.push(
    `- **Tiempo total enfocado:** ${formatearDuracionMinutos(resumen.minutosTotales)} (${formatearDuracionMinutos(resumen.minutosExpediciones)} expediciones · ${formatearDuracionMinutos(resumen.minutosLectura)} lectura)`,
  );
  lineas.push(`- **Misiones completadas:** ${resumen.misionesCompletadas}`);
  lineas.push(`- **Expediciones cerradas:** ${resumen.expedicionesCerradas}`);
  lineas.push(`- **Sesiones de lectura:** ${resumen.sesionesLectura}`);
  lineas.push(
    `- **Libros completados (biblioteca):** ${librosCompletados.length}`,
  );
  lineas.push('');

  lineas.push('## Libros completados', '');
  if (librosCompletados.length === 0) {
    lineas.push('Todavía no hay libros completados registrados.', '');
  } else {
    for (const libro of librosCompletados) {
      const autor = libro.autor?.trim();
      const encabezado = autor
        ? `### ${libro.titulo} — ${autor}`
        : `### ${libro.titulo}`;
      lineas.push(encabezado);
      const notaFinal = libro.notaFinal?.trim();
      if (notaFinal) {
        lineas.push('', `> ${notaFinal.replaceAll('\n', '\n> ')}`);
      } else {
        lineas.push('', '_Sin nota final registrada._');
      }
      lineas.push('');
    }
  }

  lineas.push('## Reflexiones privadas', '');
  if (reflexiones.length === 0) {
    lineas.push('No hay reflexiones privadas en este período.', '');
  } else {
    for (const evento of reflexiones) {
      const texto = evento.reflexion?.trim() ?? '';
      lineas.push(
        `### ${formatearFechaHistorial(evento.fechaISO)} — ${evento.titulo}`,
        '',
        texto,
        '',
      );
    }
  }

  lineas.push('## Línea de tiempo', '');
  if (params.eventos.length === 0) {
    lineas.push('No hay actividades registradas en este período.', '');
  } else {
    for (const evento of params.eventos) {
      const partes: string[] = [
        `**${formatearFechaHistorial(evento.fechaISO)}**`,
        `[${evento.etiquetaTipo} · ${evento.estadoEtiqueta}]`,
        evento.titulo,
      ];
      if (evento.duracionMin !== undefined) {
        partes.push(`(${formatearDuracionMinutos(evento.duracionMin)})`);
      }
      if (evento.subtitulo) {
        partes.push(`— ${evento.subtitulo}`);
      }
      if (evento.recompensas.length > 0) {
        partes.push(`| ${evento.recompensas.join(', ')}`);
      }
      lineas.push(`- ${partes.join(' ')}`);
    }
    lineas.push('');
  }

  return lineas.join('\n');
}

/** Dispara la descarga de un archivo de texto en el navegador liberando el objeto URL. */
export function descargarArchivoTexto(
  contenido: string,
  nombreArchivo: string,
  tipoMime: string,
): void {
  const blob = new Blob([contenido], { type: tipoMime });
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

/** Genera y descarga el diario de Focus RPG en formato Markdown. */
export function descargarDiarioMarkdown(params: {
  eventos: readonly EventoHistorial[];
  libros: readonly Libro[];
  nombreJugador?: string;
  etiquetaPeriodo: string;
  generadoEnISO: string;
}): void {
  const contenido = generarDiarioMarkdown(params);
  const nombreArchivo = `focus-rpg-diario-${params.generadoEnISO}.md`;
  descargarArchivoTexto(contenido, nombreArchivo, 'text/markdown;charset=utf-8');
}

/** Genera y descarga la tabla del historial en formato CSV compatible con UTF-8. */
export function descargarHistorialCSV(
  eventos: readonly EventoHistorial[],
  generadoEnISO: string,
): void {
  const contenido = generarHistorialCSV(eventos);
  const nombreArchivo = `focus-rpg-historial-${generadoEnISO}.csv`;
  descargarArchivoTexto(contenido, nombreArchivo, 'text/csv;charset=utf-8');
}
