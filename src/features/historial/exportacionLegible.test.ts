import { describe, expect, it } from 'vitest';
import type { Libro } from '../../domain/tipos';
import type { EventoHistorial } from './eventosHistorial';
import {
  escaparCampoCSV,
  generarDiarioMarkdown,
  generarHistorialCSV,
} from './exportacionLegible';

describe('exportacionLegible', () => {
  it('escapa campos CSV según RFC 4180 (comas, comillas dobles y saltos de línea)', () => {
    expect(escaparCampoCSV('texto simple')).toBe('texto simple');
    expect(escaparCampoCSV('uno, dos')).toBe('"uno, dos"');
    expect(escaparCampoCSV('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(escaparCampoCSV('línea 1\nlínea 2')).toBe('"línea 1\nlínea 2"');
    expect(escaparCampoCSV('línea 1\r\nlínea 2')).toBe('"línea 1\r\nlínea 2"');
    expect(escaparCampoCSV('mezcla, "comillas"\ny salto')).toBe(
      '"mezcla, ""comillas""\ny salto"',
    );
  });

  it('genera CSV con BOM UTF-8, encabezados en español y filas separadas con CRLF', () => {
    const eventos: EventoHistorial[] = [
      {
        id: 'lectura-1',
        tipo: 'lectura',
        etiquetaTipo: 'Lectura',
        tonoTipo: 'restauracion',
        fechaISO: '2026-05-15',
        ordenTiempo: 10,
        titulo: 'Ficciones, edición "anotada"',
        subtitulo: '20 páginas · Cap.: Tlön',
        duracionMin: 30,
        estadoEtiqueta: 'Registrada',
        recompensas: ['+6 vínculo Bibliotecaria'],
        reflexion: 'Primera línea\nSegunda línea',
      },
    ];

    const csv = generarHistorialCSV(eventos);
    expect(csv.startsWith('\uFEFF')).toBe(true);

    const sinBom = csv.slice(1);
    const partes = sinBom.split('\r\n');
    expect(partes[0]).toBe(
      'Fecha,Tipo,Estado,Título,Detalle,Duración (min),Recompensas,Reflexión',
    );
    expect(sinBom).toContain(
      '15/05/2026,Lectura,Registrada,"Ficciones, edición ""anotada""",20 páginas · Cap.: Tlön,30,+6 vínculo Bibliotecaria,"Primera línea\nSegunda línea"',
    );
  });

  it('genera diario Markdown con libros completados, nota final y reflexiones en orden cronológico', () => {
    const libros: Libro[] = [
      {
        id: 1,
        titulo: 'El túnel',
        autor: 'Ernesto Sabato',
        estado: 'completado',
        paginaActual: 150,
        paginasTotales: 150,
        iniciadoEn: 100,
        completadoEn: 500,
        notaFinal: 'Un cierre intenso.\nPara releer con calma.',
      },
      {
        id: 2,
        titulo: 'Libro en curso',
        estado: 'leyendo',
        paginaActual: 20,
        iniciadoEn: 200,
      },
    ];

    const eventos: EventoHistorial[] = [
      {
        id: 'l-reciente',
        tipo: 'lectura',
        etiquetaTipo: 'Lectura',
        tonoTipo: 'restauracion',
        fechaISO: '2026-05-15',
        ordenTiempo: 2,
        titulo: 'El túnel',
        duracionMin: 35,
        estadoEtiqueta: 'Registrada',
        recompensas: ['+7 vínculo Bibliotecaria'],
        reflexion: 'Reflexión del final.',
      },
      {
        id: 'l-anterior',
        tipo: 'lectura',
        etiquetaTipo: 'Lectura',
        tonoTipo: 'restauracion',
        fechaISO: '2026-05-10',
        ordenTiempo: 1,
        titulo: 'El túnel',
        duracionMin: 25,
        estadoEtiqueta: 'Registrada',
        recompensas: ['+5 vínculo Bibliotecaria'],
        reflexion: 'Primera impresión.',
      },
      {
        id: 'm-1',
        tipo: 'mision',
        etiquetaTipo: 'Misión',
        tonoTipo: 'acento',
        fechaISO: '2026-05-12',
        ordenTiempo: 1,
        titulo: 'Repasar apuntes',
        estadoEtiqueta: 'Completa',
        recompensas: ['+20 XP'],
      },
    ];

    const md = generarDiarioMarkdown({
      eventos,
      libros,
      nombreJugador: 'Sofía',
      etiquetaPeriodo: 'Este mes',
      generadoEnISO: '2026-05-15',
    });

    expect(md).toContain('# Diario de Focus RPG');
    expect(md).toContain('**Protagonista:** Sofía');
    expect(md).toContain('**Período:** Este mes');
    expect(md).toContain('**Tiempo total enfocado:** 1 h');
    expect(md).toContain('**Misiones completadas:** 1');
    expect(md).toContain('**Sesiones de lectura:** 2');
    expect(md).toContain('### El túnel — Ernesto Sabato');
    expect(md).toContain('> Un cierre intenso.\n> Para releer con calma.');
    expect(md).not.toContain('Libro en curso');

    const indicePrimera = md.indexOf('Primera impresión.');
    const indiceFinal = md.indexOf('Reflexión del final.');
    expect(indicePrimera).toBeGreaterThan(-1);
    expect(indiceFinal).toBeGreaterThan(indicePrimera);
  });

  it('genera diario Markdown claro cuando no hay libros, reflexiones ni actividades', () => {
    const md = generarDiarioMarkdown({
      eventos: [],
      libros: [],
      etiquetaPeriodo: 'Últimos 7 días',
      generadoEnISO: '2026-05-15',
    });

    expect(md).toContain('**Período:** Últimos 7 días');
    expect(md).toContain('Todavía no hay libros completados registrados.');
    expect(md).toContain('No hay reflexiones privadas en este período.');
    expect(md).toContain('No hay actividades registradas en este período.');
  });
});
