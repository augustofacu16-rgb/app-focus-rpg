import { describe, expect, it } from 'vitest';
import {
  MARCADOR_NOMBRE_JUGADOR,
  RESPALDO_NOMBRE_JUGADOR,
  interpolarNombreJugador,
} from './interpolacionTexto';

describe('interpolacionTexto', () => {
  it('expone las constantes esperadas del marcador y respaldo', () => {
    expect(RESPALDO_NOMBRE_JUGADOR).toBe('Aventurero/a');
    expect(MARCADOR_NOMBRE_JUGADOR).toBe('{{nombreJugador}}');
  });

  it('conserva intacto un texto que no contiene el marcador', () => {
    expect(interpolarNombreJugador('Bienvenido al pueblo.', 'Lucía')).toBe(
      'Bienvenido al pueblo.',
    );
  });

  it('reemplaza todas las apariciones del marcador recortando espacios', () => {
    expect(
      interpolarNombreJugador(
        'Hola {{nombreJugador}}, tu turno empieza ahora, {{nombreJugador}}.',
        '  Sofía  ',
      ),
    ).toBe('Hola Sofía, tu turno empieza ahora, Sofía.');
  });

  it('es inmune a patrones especiales de reemplazo como $& y $$', () => {
    expect(
      interpolarNombreJugador('Saludos, {{nombreJugador}}.', '$& $$ $1 $` $\''),
    ).toBe('Saludos, $& $$ $1 $` $\'.');
  });

  it('usa el respaldo por defecto cuando nombreJugador es indefinido, vacío, solo espacios o no string', () => {
    expect(interpolarNombreJugador('Hola {{nombreJugador}}')).toBe(
      'Hola Aventurero/a',
    );
    expect(interpolarNombreJugador('Hola {{nombreJugador}}', '')).toBe(
      'Hola Aventurero/a',
    );
    expect(interpolarNombreJugador('Hola {{nombreJugador}}', '   ')).toBe(
      'Hola Aventurero/a',
    );
    expect(
      interpolarNombreJugador(
        'Hola {{nombreJugador}}',
        123 as unknown as string,
      ),
    ).toBe('Hola Aventurero/a');
  });

  it('permite respaldo personalizado y cae al respaldo por defecto si también está vacío', () => {
    expect(
      interpolarNombreJugador('Hola {{nombreJugador}}', '  ', '  Viajero  '),
    ).toBe('Hola Viajero');
    expect(
      interpolarNombreJugador('Hola {{nombreJugador}}', '', '   '),
    ).toBe('Hola Aventurero/a');
    expect(
      interpolarNombreJugador(
        'Hola {{nombreJugador}}',
        undefined,
        null as unknown as string,
      ),
    ).toBe('Hola Aventurero/a');
  });
});
