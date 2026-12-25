import { describe, expect, it } from 'vitest';
import {
  obtenerDialogoEvento,
  obtenerSpritePersonaje,
  type EventoDialogo,
} from './dialogos';
import {
  MARCADOR_NOMBRE_JUGADOR,
  RESPALDO_NOMBRE_JUGADOR,
} from './interpolacionTexto';

const TODOS_LOS_EVENTOS: readonly EventoDialogo[] = [
  'misionCompletada',
  'expedicionIniciada',
  'expedicionCompletada',
  'expedicionInterrumpida',
  'lecturaRegistrada',
  'libroCompletado',
  'bibliotecaRestaurada',
  'subidaNivel',
  'subidaVinculo',
];

describe('dialogos', () => {
  it('devuelve una línea válida y no vacía para los 9 eventos del catálogo', () => {
    for (const evento of TODOS_LOS_EVENTOS) {
      const linea = obtenerDialogoEvento(evento, { nombreJugador: 'Lucía' });
      expect(linea).not.toBeNull();
      expect(linea?.personajeId.trim().length).toBeGreaterThan(0);
      expect(linea?.hablante.trim().length).toBeGreaterThan(0);
      expect(linea?.rol?.trim().length).toBeGreaterThan(0);
      expect(linea?.sprite?.trim().length).toBeGreaterThan(0);
      expect(linea?.expresion.trim().length).toBeGreaterThan(0);
      expect(linea?.texto.trim().length).toBeGreaterThan(0);
      expect(linea?.texto).not.toContain(MARCADOR_NOMBRE_JUGADOR);
    }
  });

  it('interpola nombreJugador y aplica el respaldo por defecto cuando falta o está vacío', () => {
    const conNombre = obtenerDialogoEvento('misionCompletada', {
      nombreJugador: 'Mateo',
      semilla: 0,
    });
    expect(conNombre?.texto).toContain('Mateo');
    expect(conNombre?.texto).not.toContain(MARCADOR_NOMBRE_JUGADOR);

    const sinNombre = obtenerDialogoEvento('misionCompletada', {
      semilla: 0,
    });
    expect(sinNombre?.texto).toContain(RESPALDO_NOMBRE_JUGADOR);

    const nombreVacio = obtenerDialogoEvento('misionCompletada', {
      nombreJugador: '   ',
      semilla: 0,
    });
    expect(nombreVacio?.texto).toContain(RESPALDO_NOMBRE_JUGADOR);
  });

  it('filtra por personajeId cuando existe una entrada específica en el evento', () => {
    const lineaAventurera = obtenerDialogoEvento('misionCompletada', {
      personajeId: 'aventurera',
      nombreJugador: 'Sofía',
    });
    expect(lineaAventurera?.personajeId).toBe('aventurera');
    expect(lineaAventurera?.hablante).toBe('Aventurera');
    expect(lineaAventurera?.rol).toBe('Aventurero/a');
    expect(lineaAventurera?.sprite).toBe('aventurera.webp');

    const lineaBibliotecaria = obtenerDialogoEvento('expedicionCompletada', {
      personajeId: 'bibliotecaria',
    });
    expect(lineaBibliotecaria?.personajeId).toBe('bibliotecaria');
    expect(lineaBibliotecaria?.hablante).toBe('Bibliotecaria');
    expect(lineaBibliotecaria?.rol).toBe('Bibliotecaria');
    expect(lineaBibliotecaria?.sprite).toBe('bibliotecaria.webp');
  });

  it('usa el arreglo completo como fallback si el personajeId no tiene entrada en ese evento', () => {
    const fallbackPersonajeValido = obtenerDialogoEvento('lecturaRegistrada', {
      personajeId: 'aventurera',
      nombreJugador: 'Clara',
    });
    expect(fallbackPersonajeValido).not.toBeNull();
    expect(fallbackPersonajeValido?.personajeId).toBe('bibliotecaria');
    expect(fallbackPersonajeValido?.texto).toContain('Clara');

    const fallbackInexistente = obtenerDialogoEvento('libroCompletado', {
      personajeId: 'personaje_desconocido',
    });
    expect(fallbackInexistente).not.toBeNull();
    expect(fallbackInexistente?.personajeId).toBe('bibliotecaria');
  });

  it('selecciona de forma determinista y rota según la semilla', () => {
    const sinSemilla = obtenerDialogoEvento('misionCompletada');
    const semillaCero = obtenerDialogoEvento('misionCompletada', { semilla: 0 });
    const semillaUno = obtenerDialogoEvento('misionCompletada', { semilla: 1 });
    const semillaDos = obtenerDialogoEvento('misionCompletada', { semilla: 2 });
    const semillaTres = obtenerDialogoEvento('misionCompletada', { semilla: 3 });
    const semillaNegativa = obtenerDialogoEvento('misionCompletada', {
      semilla: -1,
    });
    const semillaDecimal = obtenerDialogoEvento('misionCompletada', {
      semilla: 1.9,
    });
    const semillaNoFinita = obtenerDialogoEvento('misionCompletada', {
      semilla: Number.NaN,
    });

    expect(sinSemilla).toEqual(semillaCero);
    expect(semillaNoFinita).toEqual(semillaCero);
    expect(semillaTres).toEqual(semillaCero);
    expect(semillaUno?.texto).not.toBe(semillaCero?.texto);
    expect(semillaDos?.texto).not.toBe(semillaUno?.texto);
    expect(semillaNegativa).toEqual(semillaUno);
    expect(semillaDecimal).toEqual(semillaUno);
  });

  it('devuelve null si se solicita un evento inexistente', () => {
    expect(
      obtenerDialogoEvento('eventoInexistente' as EventoDialogo),
    ).toBeNull();
  });

  it('resuelve el sprite para IDs existentes y devuelve undefined para inexistentes', () => {
    expect(obtenerSpritePersonaje('guia')).toBe('guia.webp');
    expect(obtenerSpritePersonaje('aventurera')).toBe('aventurera.webp');
    expect(obtenerSpritePersonaje('bibliotecaria')).toBe('bibliotecaria.webp');
    expect(obtenerSpritePersonaje('inexistente')).toBeUndefined();
    expect(obtenerSpritePersonaje('')).toBeUndefined();
  });
});
