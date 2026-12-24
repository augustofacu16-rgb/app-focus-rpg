import { useLiveQuery } from 'dexie-react-hooks';
import { Compass, Heart, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import { obtenerProgresoVinculo } from '../../domain/progresion';
import type { Personaje, RolPersonaje } from '../../domain/tipos';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { ContenedorPersonaje } from '../../ui/contenedores/ContenedorPersonaje';
import { ModalDetallePersonaje } from './ModalDetallePersonaje';

const ETIQUETAS_ROL: Record<RolPersonaje, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

const RESUMEN_ROL: Record<RolPersonaje, string> = {
  guia: 'Bienvenida diaria y tablero de objetivos.',
  aventurero: 'Protagonista de las expediciones de enfoque.',
  bibliotecaria: 'Custodia la restauración de la Biblioteca.',
};

const ORDEN_PERSONAJES: Record<string, number> = {
  guia: 0,
  aventurera: 1,
  bibliotecaria: 2,
};

function ordenarPersonajes(lista: Personaje[]): Personaje[] {
  return lista.toSorted(
    (a, b) =>
      (ORDEN_PERSONAJES[a.id] ?? 99) - (ORDEN_PERSONAJES[b.id] ?? 99) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}

function obtenerExpresionPersonaje(pj: Personaje): string {
  if (pj.nivel >= 2) {
    return 'orgullosa';
  }
  if (pj.nivelVinculo >= 1) {
    return 'feliz';
  }
  return 'neutral';
}

/** Vista previa compacta de aventureros con acceso al modal detallado (OPEN-09). */
export function VistaAventureros() {
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const expedicionActiva = useLiveQuery(() =>
    db.expediciones.where('estado').equals('activa').first(),
  );
  const [personajeSeleccionadoId, setPersonajeSeleccionadoId] = useState<
    string | null
  >(null);

  const cargando = personajes === undefined;

  const personajesOrdenados = useMemo(
    () => (personajes ? ordenarPersonajes(personajes) : []),
    [personajes],
  );

  const personajeSeleccionado = useMemo(
    () =>
      personajesOrdenados.find((pj) => pj.id === personajeSeleccionadoId) ??
      null,
    [personajesOrdenados, personajeSeleccionadoId],
  );

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Aventureros"
        descripcion="Vista previa de tu equipo. Abrí las estadísticas detalladas de cada personaje para consultar su progresión e historial."
      />

      {cargando ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando…
          </p>
        </Tarjeta>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {personajesOrdenados.map((pj) => {
            const definicion = personajesContenido.find(
              (def) => def.id === pj.id,
            );
            const progresoVinculo = obtenerProgresoVinculo(pj.puntosVinculo);
            const enExpedicion = Boolean(
              expedicionActiva?.personajesIds.includes(pj.id),
            );

            return (
              <ContenedorPersonaje
                key={pj.id}
                nombre={pj.nombre}
                rol={ETIQUETAS_ROL[pj.rol] ?? pj.rol}
                sprite={definicion?.sprite}
                expresion={obtenerExpresionPersonaje(pj)}
                onSeleccionar={() => setPersonajeSeleccionadoId(pj.id)}
              >
                {enExpedicion ? (
                  <div>
                    <Insignia tono="acento" className="gap-1">
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      En expedición
                    </Insignia>
                  </div>
                ) : null}

                <dl className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-borde bg-superficie-alt p-2.5">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Sparkles
                        className="h-3.5 w-3.5 text-xp"
                        aria-hidden="true"
                      />
                      Experiencia
                    </dt>
                    <dd className="mt-1 text-sm font-bold tabular-nums text-texto">
                      Nivel {pj.nivel}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-borde bg-superficie-alt p-2.5">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Heart
                        className="h-3.5 w-3.5 text-vinculo"
                        aria-hidden="true"
                      />
                      Vínculo
                    </dt>
                    <dd className="mt-1 text-sm font-bold tabular-nums text-texto">
                      Nivel {progresoVinculo.nivelVinculo}
                    </dd>
                  </div>
                </dl>

                <p className="text-sm text-texto-secundario">
                  {RESUMEN_ROL[pj.rol]}
                </p>
              </ContenedorPersonaje>
            );
          })}
        </div>
      )}

      <ModalDetallePersonaje
        personaje={personajeSeleccionado}
        abierto={personajeSeleccionado !== null}
        origen="aventureros"
        onCerrar={() => setPersonajeSeleccionadoId(null)}
      />
    </section>
  );
}
