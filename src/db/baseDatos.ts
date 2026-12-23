import Dexie, { type EntityTable } from 'dexie';
import balance from '../content/balance.json';
import edificiosContenido from '../content/edificios.json';
import personajesContenido from '../content/personajes.json';
import type {
  Edificio,
  EstadoVisualEdificio,
  Expedicion,
  Libro,
  Mision,
  Personaje,
  Recursos,
  RegistroLectura,
  RolPersonaje,
} from '../domain/tipos';

/** Base de datos local IndexedDB administrada con Dexie 4. */
export class BaseDatosFocus extends Dexie {
  misiones!: EntityTable<Mision, 'id'>;
  expediciones!: EntityTable<Expedicion, 'id'>;
  personajes!: EntityTable<Personaje, 'id'>;
  libros!: EntityTable<Libro, 'id'>;
  registrosLectura!: EntityTable<RegistroLectura, 'id'>;
  edificios!: EntityTable<Edificio, 'id'>;
  recursos!: EntityTable<Recursos, 'id'>;

  constructor(nombre = 'focus-rpg') {
    super(nombre);
    this.version(1).stores({
      misiones: '++id, fecha, estado',
      expediciones: '++id, estado, iniciadaEn',
      personajes: 'id',
      libros: '++id, estado',
      registrosLectura: '++id, libroId, fecha',
      edificios: 'id, tipo',
      recursos: 'id',
    });
  }
}

/** Instancia principal de la base de datos de la aplicación. */
export const db = new BaseDatosFocus();

/**
 * Carga inicial idempotente: agrega únicamente los personajes, edificios
 * y el registro principal de recursos que todavía no existan.
 * Nunca sobrescribe datos modificados por el usuario.
 */
export async function inicializarBaseDatos(
  base: BaseDatosFocus = db,
): Promise<void> {
  await base.transaction(
    'rw',
    [base.personajes, base.edificios, base.recursos],
    async () => {
      for (const pj of personajesContenido) {
        const existente = await base.personajes.get(pj.id);
        if (!existente) {
          await base.personajes.add({
            id: pj.id,
            nombre: pj.nombre,
            rol: pj.rol as RolPersonaje,
            nivel: 1,
            xp: 0,
            puntosVinculo: 0,
            nivelVinculo: 0,
          });
        }
      }

      for (const ed of edificiosContenido) {
        const existente = await base.edificios.get(ed.id);
        if (!existente) {
          await base.edificios.add({
            id: ed.id,
            tipo: ed.tipo as 'biblioteca',
            minutosTotales: 0,
            librosCompletados: 0,
            estadoVisual: ed.estadoInicial as EstadoVisualEdificio,
          });
        }
      }

      const recursosExistentes = await base.recursos.get('principal');
      if (!recursosExistentes) {
        await base.recursos.add({
          id: 'principal',
          monedas: balance.recursosIniciales.monedas,
          materiales: balance.recursosIniciales.materiales,
        });
      }
    },
  );
}
