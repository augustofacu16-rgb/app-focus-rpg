import { describe, expect, it } from 'vitest';
import {
  MAX_AVISOS_VISIBLES,
  reducirAvisos,
  type AvisoFlotanteItem,
} from './sistemaAvisos';

function crearAviso(id: string): AvisoFlotanteItem {
  return {
    id,
    titulo: `Aviso ${id}`,
    tono: 'info',
    duracionMs: 5500,
  };
}

describe('reducirAvisos', () => {
  it('agrega avisos y conserva únicamente los últimos MAX_AVISOS_VISIBLES', () => {
    let estado: AvisoFlotanteItem[] = [];
    for (let i = 1; i <= MAX_AVISOS_VISIBLES + 2; i += 1) {
      estado = reducirAvisos(estado, {
        tipo: 'agregar',
        aviso: crearAviso(String(i)),
      });
    }

    expect(estado).toHaveLength(MAX_AVISOS_VISIBLES);
    expect(estado.map((a) => a.id)).toEqual(['3', '4', '5', '6']);
  });

  it('cierra un aviso puntual y permite limpiar toda la pila', () => {
    let estado = [crearAviso('a'), crearAviso('b'), crearAviso('c')];
    estado = reducirAvisos(estado, { tipo: 'cerrar', id: 'b' });
    expect(estado.map((a) => a.id)).toEqual(['a', 'c']);

    estado = reducirAvisos(estado, { tipo: 'limpiar' });
    expect(estado).toEqual([]);
  });

  it('evita duplicados cuando llega un aviso con el mismo identificador', () => {
    const inicial = [crearAviso('1'), crearAviso('2')];
    const actualizado = reducirAvisos(inicial, {
      tipo: 'agregar',
      aviso: { ...crearAviso('1'), titulo: 'Aviso actualizado' },
    });

    expect(actualizado).toHaveLength(2);
    expect(actualizado[1].titulo).toBe('Aviso actualizado');
  });
});
