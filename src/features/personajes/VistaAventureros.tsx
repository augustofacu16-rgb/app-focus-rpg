import { useLiveQuery } from 'dexie-react-hooks';
import { Clock, Compass, Heart, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import {
  calcularXpRequeridaNivel,
  obtenerProgresoVinculo,
} from '../../domain/progresion';
import type { Expedicion, Personaje, RolPersonaje } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { ContenedorPersonaje } from '../../ui/contenedores/ContenedorPersonaje';

const ETIQUETAS_ROL: Record<RolPersonaje, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

const RESUMEN_ROL: Record<RolPersonaje, string> = {
  guia: 'Coordina la bienvenida diaria y el tablero de objetivos. Gana vínculo al completar misiones y al participar en expediciones.',
  aventurero:
    'Protagonista principal de las expediciones de enfoque. Gana experiencia al completar misiones y al cerrar expediciones, además de vínculo por participar.',
  bibliotecaria:
    'Custodia la restauración de la Biblioteca. Gana vínculo con cada sesión y libro completado, y también experiencia y vínculo si la incluís en una expedición.',
};

const ORDEN_PERSONAJES: Record<string, number> = {
  guia: 0,
  aventurera: 1,
  bibliotecaria: 2,
};

interface EstadisticasParticipacion {
  total: number;
  cerradas: number;
  activas: number;
  tiempoAcumuladoMs: number;
}

function duracionExpedicionMs(expedicion: Expedicion): number {
  if (expedicion.estado === 'activa') {
    return 0;
  }
  const planificada = Math.max(0, expedicion.duracionPlanificadaMs);
  if (expedicion.estado === 'interrumpida') {
    return Math.min(Math.max(0, expedicion.duracionRealMs), planificada);
  }
  return planificada;
}

function formatearDuracion(ms: number): string {
  const minutosTotales = Math.floor(Math.max(0, ms) / 60_000);
  const horas = Math.floor(minutosTotales / 60);
  const minutos = minutosTotales % 60;
  if (horas === 0) {
    return `${minutos} min`;
  }
  if (minutos === 0) {
    return `${horas} h`;
  }
  return `${horas} h ${minutos} min`;
}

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

/** Vista detallada de aventureros con doble eje de progresión (XP y vínculo, OPEN-09). */
export function VistaAventureros() {
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const expediciones = useLiveQuery(() => db.expediciones.toArray());

  const cargando = personajes === undefined || expediciones === undefined;

  const personajesOrdenados = useMemo(
    () => (personajes ? ordenarPersonajes(personajes) : []),
    [personajes],
  );

  const estadisticasPorId = useMemo(() => {
    const mapa = new Map<string, EstadisticasParticipacion>();
    if (!expediciones) {
      return mapa;
    }

    for (const expedicion of expediciones) {
      const unicos = Array.from(new Set(expedicion.personajesIds));
      const duracion = duracionExpedicionMs(expedicion);
      for (const idPersonaje of unicos) {
        const previo = mapa.get(idPersonaje) ?? {
          total: 0,
          cerradas: 0,
          activas: 0,
          tiempoAcumuladoMs: 0,
        };
        previo.total += 1;
        if (expedicion.estado === 'activa') {
          previo.activas += 1;
        } else {
          previo.cerradas += 1;
          previo.tiempoAcumuladoMs += duracion;
        }
        mapa.set(idPersonaje, previo);
      }
    }

    return mapa;
  }, [expediciones]);

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Aventureros"
        descripcion="Fichas de tu equipo diferenciando experiencia de campaña y vínculo afectivo."
      />

      <Tarjeta className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-texto">
            <Sparkles className="h-4 w-4 text-xp" aria-hidden="true" />
            Nivel de experiencia (XP)
          </p>
          <p className="text-sm text-texto-secundario">
            Escala con cada nivel según la curva de progresión. Refleja el
            desempeño acumulado en misiones y expediciones.
          </p>
        </div>
        <div className="space-y-1">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-texto">
            <Heart className="h-4 w-4 text-vinculo" aria-hidden="true" />
            Nivel afectivo / Vínculo
          </p>
          <p className="text-sm text-texto-secundario">
            Disponible para todos los personajes. Crece de forma continua con
            tus interacciones diarias, expediciones y lecturas.
          </p>
        </div>
      </Tarjeta>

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
            const xpSiguienteNivel = calcularXpRequeridaNivel(pj.nivel);
            const progresoVinculo = obtenerProgresoVinculo(pj.puntosVinculo);
            const stats = estadisticasPorId.get(pj.id) ?? {
              total: 0,
              cerradas: 0,
              activas: 0,
              tiempoAcumuladoMs: 0,
            };

            return (
              <ContenedorPersonaje
                key={pj.id}
                nombre={pj.nombre}
                rol={ETIQUETAS_ROL[pj.rol] ?? pj.rol}
                sprite={definicion?.sprite}
                expresion={obtenerExpresionPersonaje(pj)}
              >
                <div className="flex flex-wrap gap-2">
                  <IndicadorRecurso
                    tipo="xp"
                    etiqueta="nivel"
                    valor={pj.nivel}
                    compacto
                  />
                  <IndicadorRecurso
                    tipo="vinculo"
                    etiqueta="pts vínculo"
                    valor={pj.puntosVinculo}
                    compacto
                  />
                </div>

                <div className="space-y-3 rounded-lg border border-borde bg-superficie-alt p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-texto-secundario">
                      Experiencia
                    </span>
                    <Insignia tono="xp">Nivel {pj.nivel}</Insignia>
                  </div>
                  <BarraProgreso
                    etiqueta="XP hacia el próximo nivel"
                    valor={pj.xp}
                    maximo={xpSiguienteNivel}
                    variante="xp"
                    detalle={`${pj.xp} / ${xpSiguienteNivel} XP`}
                  />
                </div>

                <div className="space-y-3 rounded-lg border border-borde bg-superficie-alt p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-texto-secundario">
                      Vínculo afectivo
                    </span>
                    <Insignia tono="vinculo">
                      Nivel {progresoVinculo.nivelVinculo}
                    </Insignia>
                  </div>
                  <BarraProgreso
                    etiqueta="Progreso de vínculo"
                    valor={progresoVinculo.puntosEnNivelActual}
                    maximo={progresoVinculo.puntosPorNivel}
                    variante="vinculo"
                    detalle={`${progresoVinculo.puntosEnNivelActual} / ${progresoVinculo.puntosPorNivel} pts`}
                  />
                  <p className="text-xs text-texto-secundario tabular-nums">
                    Total acumulado: {pj.puntosVinculo} pts
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg border border-borde p-2.5">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Expediciones
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {stats.total}
                    </dd>
                    <dd className="text-xs text-texto-secundario">
                      {stats.cerradas} cerradas
                      {stats.activas > 0 ? ` · ${stats.activas} activa` : ''}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-borde p-2.5">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Tiempo total
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {formatearDuracion(stats.tiempoAcumuladoMs)}
                    </dd>
                    <dd className="text-xs text-texto-secundario">
                      En expediciones cerradas
                    </dd>
                  </div>
                </dl>

                <p className="border-t border-borde pt-3 text-sm text-texto-secundario">
                  {RESUMEN_ROL[pj.rol]}
                </p>
              </ContenedorPersonaje>
            );
          })}
        </div>
      )}
    </section>
  );
}
