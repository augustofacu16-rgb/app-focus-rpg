import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDatosFocus, inicializarBaseDatos } from './baseDatos';

let contador = 0;
const basesAbiertas: BaseDatosFocus[] = [];

function crearBasePrueba(): BaseDatosFocus {
  contador += 1;
  const base = new BaseDatosFocus(`focus-rpg-test-init-${Date.now()}-${contador}`);
  basesAbiertas.push(base);
  return base;
}

afterEach(async () => {
  while (basesAbiertas.length > 0) {
    const base = basesAbiertas.pop();
    if (base) {
      await base.delete();
    }
  }
});

describe('inicializarBaseDatos', () => {
  it('crea los 3 personajes base, la biblioteca dañada y los recursos iniciales', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    const personajes = await base.personajes.toArray();
    expect(personajes).toHaveLength(3);
    expect(personajes.map((p) => p.id).sort()).toEqual([
      'aventurera',
      'bibliotecaria',
      'guia',
    ]);
    for (const pj of personajes) {
      expect(pj.nivel).toBe(1);
      expect(pj.xp).toBe(0);
      expect(pj.puntosVinculo).toBe(0);
      expect(pj.nivelVinculo).toBe(0);
    }

    const biblioteca = await base.edificios.get('biblioteca');
    expect(biblioteca).toEqual({
      id: 'biblioteca',
      tipo: 'biblioteca',
      minutosTotales: 0,
      librosCompletados: 0,
      estadoVisual: 'danada',
    });

    const recursos = await base.recursos.get('principal');
    expect(recursos).toEqual({
      id: 'principal',
      monedas: 0,
      materiales: 0,
    });

    const estadoJugador = await base.estadoJugador.get('principal');
    expect(estadoJugador).toEqual({
      id: 'principal',
      eventosVistosIds: [],
    });

    expect(await base.progresoCampana.count()).toBe(0);
    await base.progresoCampana.put({
      nivelId: 'nivel-1',
      superado: true,
      primeraVictoriaEn: 1_700_000_000_000,
      intentos: 1,
    });
    expect(await base.progresoCampana.get('nivel-1')).toEqual({
      nivelId: 'nivel-1',
      superado: true,
      primeraVictoriaEn: 1_700_000_000_000,
      intentos: 1,
    });
  });

  it('es idempotente: llamarla dos veces no duplica registros', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);
    await inicializarBaseDatos(base);

    expect(await base.personajes.count()).toBe(3);
    expect(await base.edificios.count()).toBe(1);
    expect(await base.recursos.count()).toBe(1);
    expect(await base.estadoJugador.count()).toBe(1);
  });

  it('no sobrescribe un personaje ni el estado diario ya modificados por el usuario', async () => {
    const base = crearBasePrueba();
    await inicializarBaseDatos(base);

    await base.personajes.update('guia', {
      nivel: 4,
      xp: 85,
      puntosVinculo: 120,
      nivelVinculo: 2,
    });
    await base.estadoJugador.update('principal', {
      ultimaBienvenidaFecha: '2026-12-23',
      eventosVistosIds: ['bienvenida-1'],
    });

    await inicializarBaseDatos(base);

    const guia = await base.personajes.get('guia');
    expect(guia).toEqual({
      id: 'guia',
      nombre: 'Guía',
      rol: 'guia',
      nivel: 4,
      xp: 85,
      puntosVinculo: 120,
      nivelVinculo: 2,
    });

    const estadoJugador = await base.estadoJugador.get('principal');
    expect(estadoJugador).toEqual({
      id: 'principal',
      ultimaBienvenidaFecha: '2026-12-23',
      eventosVistosIds: ['bienvenida-1'],
    });
  });
});
