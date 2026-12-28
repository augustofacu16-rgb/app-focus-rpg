import { describe, expect, it } from 'vitest';
import cinematicasCatalogo from '../content/cinematicas.json';
import personajesCatalogo from '../content/personajes.json';
import {
  POSICIONES_ESCENA_VALIDAS,
  RESPALDO_NOMBRE_JUGADOR,
  calcularEsperaModoAutomaticoMs,
  interpolarTextoCinematica,
  obtenerFondoEfectivoPaso,
  obtenerIdEventoCinematica,
  resolverActoresPaso,
  validarCinematica,
  type Cinematica,
  type PasoCinematica,
} from './cinematicas';

function crearPasoBase(parcial: Partial<PasoCinematica> = {}): PasoCinematica {
  return {
    id: 'paso-1',
    hablanteId: 'guia',
    texto: 'Texto de prueba',
    personajesEnPantalla: [
      {
        personajeId: 'guia',
        posicion: 'centro',
      },
    ],
    ...parcial,
  };
}

function crearCinematicaValida(parcial: Partial<Cinematica> = {}): Cinematica {
  return {
    id: 'prueba-cinematica',
    titulo: 'Cinemática de prueba',
    categoria: 'evento',
    repetible: true,
    pasos: [crearPasoBase()],
    ...parcial,
  };
}

describe('dominio de cinemáticas', () => {
  describe('obtenerIdEventoCinematica', () => {
    it('antepone el prefijo cinematica- y recorta espacios', () => {
      expect(obtenerIdEventoCinematica('intro-demo')).toBe('cinematica-intro-demo');
      expect(obtenerIdEventoCinematica('  evento-especial  ')).toBe(
        'cinematica-evento-especial',
      );
    });
  });

  describe('interpolarTextoCinematica', () => {
    it('reemplaza todas las apariciones del marcador con el nombre del jugador', () => {
      const resultado = interpolarTextoCinematica(
        'Hola {{nombreJugador}}, bienvenido/a {{nombreJugador}}.',
        'Lucía',
      );
      expect(resultado).toBe('Hola Lucía, bienvenido/a Lucía.');
    });

    it('recorta espacios del nombre del jugador y trata $& como texto literal', () => {
      expect(interpolarTextoCinematica('Hola {{nombreJugador}}', '  Mateo  ')).toBe(
        'Hola Mateo',
      );
      expect(
        interpolarTextoCinematica('Hola {{nombreJugador}}!', '$& $1 $$'),
      ).toBe('Hola $& $1 $$!');
    });

    it('usa el respaldo cuando el nombre es indefinido, vacío o solo espacios', () => {
      expect(interpolarTextoCinematica('Hola {{nombreJugador}}')).toBe(
        `Hola ${RESPALDO_NOMBRE_JUGADOR}`,
      );
      expect(interpolarTextoCinematica('Hola {{nombreJugador}}', '   ')).toBe(
        `Hola ${RESPALDO_NOMBRE_JUGADOR}`,
      );
      expect(
        interpolarTextoCinematica('Hola {{nombreJugador}}', '', '  Viajero  '),
      ).toBe('Hola Viajero');
    });

    it('cae al respaldo por defecto si también el respaldo recibido está vacío', () => {
      expect(interpolarTextoCinematica('Hola {{nombreJugador}}', '   ', '   ')).toBe(
        'Hola Aventurero/a',
      );
    });
  });

  describe('obtenerFondoEfectivoPaso', () => {
    const pasos: PasoCinematica[] = [
      crearPasoBase({ id: 'p1', fondo: 'pueblo_principal.webp' }),
      crearPasoBase({ id: 'p2', fondo: undefined }),
      crearPasoBase({ id: 'p3', fondo: '   ' }),
      crearPasoBase({ id: 'p4', fondo: 'biblioteca_danada.webp' }),
      crearPasoBase({ id: 'p5' }),
    ];

    it('hereda el último fondo no vacío hasta el índice indicado', () => {
      expect(obtenerFondoEfectivoPaso(pasos, 0)).toBe('pueblo_principal.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 1)).toBe('pueblo_principal.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 2)).toBe('pueblo_principal.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 3)).toBe('biblioteca_danada.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 4)).toBe('biblioteca_danada.webp');
    });

    it('maneja índices fuera de rango, negativos o listas vacías', () => {
      expect(obtenerFondoEfectivoPaso([], 0)).toBeUndefined();
      expect(obtenerFondoEfectivoPaso(pasos, -1)).toBeUndefined();
      expect(obtenerFondoEfectivoPaso(pasos, 99)).toBe('biblioteca_danada.webp');
      expect(
        obtenerFondoEfectivoPaso([crearPasoBase({ id: 'sin-fondo' })], 0),
      ).toBeUndefined();
    });
  });

  describe('resolverActoresPaso', () => {
    it('deduplica por personajeId conservando la primera aparición y ordena de izquierda a derecha', () => {
      const paso = crearPasoBase({
        hablanteId: 'aventurera',
        expresionHablante: '  orgullosa  ',
        personajesEnPantalla: [
          { personajeId: 'aventurera', expresion: 'neutral', posicion: 'derecha' },
          { personajeId: 'bibliotecaria', expresion: 'neutral', posicion: 'centro' },
          { personajeId: 'guia', expresion: 'feliz', posicion: 'izquierda' },
          { personajeId: 'aventurera', expresion: 'triste', posicion: 'izquierda' },
        ],
      });

      expect(resolverActoresPaso(paso)).toEqual([
        { personajeId: 'guia', expresion: 'feliz', posicion: 'izquierda', activo: false },
        {
          personajeId: 'bibliotecaria',
          expresion: 'neutral',
          posicion: 'centro',
          activo: false,
        },
        {
          personajeId: 'aventurera',
          expresion: 'orgullosa',
          posicion: 'derecha',
          activo: true,
        },
      ]);
    });

    it('conserva la expresión propia del actor si expresionHablante está vacía y preserva empates de posición', () => {
      const paso = crearPasoBase({
        hablanteId: 'guia',
        expresionHablante: '   ',
        personajesEnPantalla: [
          { personajeId: 'bibliotecaria', expresion: 'neutral', posicion: 'centro' },
          { personajeId: 'guia', expresion: 'feliz', posicion: 'centro' },
        ],
      });

      expect(resolverActoresPaso(paso)).toEqual([
        {
          personajeId: 'bibliotecaria',
          expresion: 'neutral',
          posicion: 'centro',
          activo: false,
        },
        { personajeId: 'guia', expresion: 'feliz', posicion: 'centro', activo: true },
      ]);
    });

    it('marca todos los actores como inactivos cuando habla el narrador (hablanteId: null)', () => {
      const paso = crearPasoBase({
        hablanteId: null,
        expresionHablante: 'feliz',
        personajesEnPantalla: [
          { personajeId: 'guia', expresion: 'neutral', posicion: 'izquierda' },
          { personajeId: 'aventurera', posicion: 'derecha' },
        ],
      });

      expect(resolverActoresPaso(paso)).toEqual([
        { personajeId: 'guia', expresion: 'neutral', posicion: 'izquierda', activo: false },
        { personajeId: 'aventurera', posicion: 'derecha', activo: false },
      ]);
    });
  });

  describe('validarCinematica', () => {
    it('aprueba una cinemática válida', () => {
      const resultado = validarCinematica(crearCinematicaValida());
      expect(resultado).toEqual({ valida: true, errores: [] });
    });

    it('rechaza id o título vacíos y ausencia de pasos', () => {
      const resultado = validarCinematica(
        crearCinematicaValida({ id: '   ', titulo: '', pasos: [] }),
      );

      expect(resultado.valida).toBe(false);
      expect(resultado.errores.length).toBeGreaterThanOrEqual(3);
    });

    it('rechaza pasos con id vacío o duplicado, texto vacío y propiedades inválidas', () => {
      const cinematicaInvalida = crearCinematicaValida({
        pasos: [
          crearPasoBase({
            id: 'paso-a',
            texto: '   ',
            transicionFondo: 'zoom' as unknown as 'corte',
            pausaSugeridaMs: -10,
            personajesEnPantalla: [
              { personajeId: 'guia', posicion: 'centro' },
              { personajeId: 'guia', posicion: 'izquierda' },
              {
                personajeId: ' ',
                posicion: 'arriba' as unknown as (typeof POSICIONES_ESCENA_VALIDAS)[number],
              },
            ],
          }),
          crearPasoBase({
            id: 'paso-a',
            texto: 'Segundo paso',
            pausaSugeridaMs: Number.NaN,
            personajesEnPantalla: [],
          }),
          crearPasoBase({
            id: '   ',
            texto: 'Paso sin id',
            personajesEnPantalla: [],
          }),
        ],
      });

      const resultado = validarCinematica(cinematicaInvalida);
      expect(resultado.valida).toBe(false);
      expect(resultado.errores.length).toBeGreaterThanOrEqual(8);
    });
  });

  describe('catálogo src/content/cinematicas.json', () => {
    it('contiene la demo intro-demo con 9 pasos válidos y personajes existentes', () => {
      const catalogo = cinematicasCatalogo as Cinematica[];
      const idsPersonajesReales = new Set(personajesCatalogo.map((p) => p.id));

      expect(Array.isArray(catalogo)).toBe(true);
      expect(catalogo.length).toBeGreaterThanOrEqual(1);

      const demo = catalogo.find((item) => item.id === 'intro-demo');
      expect(demo).toBeDefined();
      expect(demo?.titulo).toBe('Llegada al pueblo (Demo)');
      expect(demo?.categoria).toBe('demo');
      expect(demo?.repetible).toBe(true);
      expect(demo?.pasos).toHaveLength(9);

      for (const cinematica of catalogo) {
        const validacion = validarCinematica(cinematica);
        expect(validacion.errores).toEqual([]);
        expect(validacion.valida).toBe(true);

        for (const paso of cinematica.pasos) {
          if (paso.hablanteId !== null) {
            expect(idsPersonajesReales.has(paso.hablanteId)).toBe(true);
          }
          for (const actor of paso.personajesEnPantalla) {
            expect(idsPersonajesReales.has(actor.personajeId)).toBe(true);
          }
        }
      }
    });

    it('hereda fondos correctamente en todos los pasos de intro-demo', () => {
      const catalogo = cinematicasCatalogo as Cinematica[];
      const demo = catalogo.find((item) => item.id === 'intro-demo');
      expect(demo).toBeDefined();
      const pasos = demo!.pasos;

      expect(obtenerFondoEfectivoPaso(pasos, 0)).toBe('pueblo_principal.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 5)).toBe('pueblo_principal.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 6)).toBe('biblioteca_danada.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 7)).toBe('biblioteca_danada.webp');
      expect(obtenerFondoEfectivoPaso(pasos, 8)).toBe('pueblo_principal.webp');
    });

    it('usa únicamente fondos existentes y marcador {{nombreJugador}} en intro-demo', () => {
      const catalogo = cinematicasCatalogo as Cinematica[];
      const demo = catalogo.find((item) => item.id === 'intro-demo')!;
      const fondosPermitidos = new Set(['pueblo_principal.webp', 'biblioteca_danada.webp']);

      for (const paso of demo.pasos) {
        if (paso.fondo !== undefined) {
          expect(fondosPermitidos.has(paso.fondo)).toBe(true);
        }
      }

      const pasosConMarcador = demo.pasos.filter((paso) =>
        paso.texto.includes('{{nombreJugador}}'),
      );
      expect(pasosConMarcador.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('calcularEsperaModoAutomaticoMs', () => {
    it('respeta pausaSugeridaMs cuando es finita y positiva, acotada entre 800 y 12000 ms', () => {
      expect(calcularEsperaModoAutomaticoMs('Texto breve', 3500)).toBe(3500);
      expect(calcularEsperaModoAutomaticoMs('Texto breve', 1234.6)).toBe(1235);
      expect(calcularEsperaModoAutomaticoMs('Texto breve', 250)).toBe(800);
      expect(calcularEsperaModoAutomaticoMs('Texto breve', 25000)).toBe(12000);
    });

    it('calcula la pausa según la longitud del texto entre 2000 y 7000 ms cuando no hay sugerencia válida', () => {
      expect(calcularEsperaModoAutomaticoMs('')).toBe(2000);
      expect(calcularEsperaModoAutomaticoMs('Hola')).toBe(2000);
      expect(calcularEsperaModoAutomaticoMs('A'.repeat(40))).toBe(1800 + 40 * 35);
      expect(calcularEsperaModoAutomaticoMs('A'.repeat(300))).toBe(7000);
    });

    it('ignora valores de pausaSugeridaMs nulos, no positivos o no finitos', () => {
      const texto = 'A'.repeat(50);
      const esperado = 1800 + 50 * 35;

      expect(calcularEsperaModoAutomaticoMs(texto, undefined)).toBe(esperado);
      expect(calcularEsperaModoAutomaticoMs(texto, 0)).toBe(esperado);
      expect(calcularEsperaModoAutomaticoMs(texto, -1500)).toBe(esperado);
      expect(calcularEsperaModoAutomaticoMs(texto, Number.NaN)).toBe(esperado);
      expect(
        calcularEsperaModoAutomaticoMs(texto, Number.POSITIVE_INFINITY),
      ).toBe(esperado);
    });
  });
});
