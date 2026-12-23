import { describe, expect, it } from 'vitest';
import {
  formatearEstadoConEtapa,
  resolverCandidatosSprite,
  resolverRutaFondo,
} from './resolucionAssets';

describe('resolucionAssets', () => {
  it('resuelve rutas de fondos locales, absolutas y vacías', () => {
    expect(resolverRutaFondo()).toBeNull();
    expect(resolverRutaFondo('   ')).toBeNull();
    expect(resolverRutaFondo('biblioteca_danada.webp')).toBe(
      '/assets/fondos/biblioteca_danada.webp',
    );
    expect(resolverRutaFondo('/custom/fondo.webp')).toBe('/custom/fondo.webp');
  });

  it('resuelve candidatos de sprite priorizando expresión con fallback base', () => {
    expect(resolverCandidatosSprite()).toEqual([]);
    expect(resolverCandidatosSprite('guia.webp')).toEqual([
      '/assets/personajes/guia.webp',
    ]);
    expect(resolverCandidatosSprite('guia.webp', 'feliz')).toEqual([
      '/assets/personajes/guia_feliz.webp',
      '/assets/personajes/guia.webp',
    ]);
    expect(resolverCandidatosSprite('guia.webp', 'neutral')).toEqual([
      '/assets/personajes/guia_neutral.webp',
      '/assets/personajes/guia.webp',
    ]);
    expect(resolverCandidatosSprite('/img/aventurera.png', 'Muy feliz')).toEqual([
      '/img/aventurera_muy_feliz.png',
      '/img/aventurera.png',
    ]);
  });

  it('formatea el estado con etapa opcional', () => {
    expect(formatearEstadoConEtapa('Estado: Dañada')).toBe('Estado: Dañada');
    expect(
      formatearEstadoConEtapa('Estado: Parcialmente restaurada', '2/3'),
    ).toBe('Estado: Parcialmente restaurada (2/3)');
  });
});
