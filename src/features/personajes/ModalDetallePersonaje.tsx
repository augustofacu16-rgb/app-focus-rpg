import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Heart,
  History,
  Package,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import { formatearFechaHoraDDMMAAAA } from '../../domain/fechas';
import type { Expedicion, Personaje, RolPersonaje } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { Insignia } from '../../ui/componentes/Insignia';
import { resolverCandidatosSprite } from '../../ui/contenedores/resolucionAssets';
import {
  calcularTiemposExpedicion,
  formatearDuracion,
  useRelojReal,
} from '../expediciones/relojExpedicion';
import {
  calcularDuracionAcreditableExpedicionMs,
  calcularEstadisticasPersonaje,
  formatearDuracionLegible,
  type MetricasPorRol,
} from './estadisticasPersonaje';

export interface PropiedadesModalDetallePersonaje {
  personaje: Personaje | null;
  abierto: boolean;
  origen: 'aventureros' | 'pueblo';
  onCerrar: () => void;
}

const ETIQUETAS_ROL: Record<RolPersonaje, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

const TITULO_SECCION_ROL: Record<RolPersonaje, string> = {
  guia: 'Desempeño de guía',
  aventurero: 'Desempeño de aventurero',
  bibliotecaria: 'Desempeño en biblioteca',
};

const ETIQUETA_ESTADO_EXPEDICION: Record<
  Expedicion['estado'],
  { texto: string; tono: 'acento' | 'restauracion' | 'neutro' }
> = {
  activa: { texto: 'En curso', tono: 'acento' },
  completada: { texto: 'Completada', tono: 'restauracion' },
  interrumpida: { texto: 'Interrumpida', tono: 'neutro' },
};

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

function obtenerExpresionPersonaje(personaje: Personaje): string {
  if (personaje.nivel >= 2) {
    return 'orgullosa';
  }
  if (personaje.nivelVinculo >= 1) {
    return 'feliz';
  }
  return 'neutral';
}

interface PropiedadesRetratoPersonaje {
  nombre: string;
  sprite?: string;
  expresion: string;
}

function RetratoPersonaje({
  nombre,
  sprite,
  expresion,
}: PropiedadesRetratoPersonaje) {
  const candidatos = resolverCandidatosSprite(sprite, expresion);
  const claveCandidatos = candidatos.join('|');
  const [estadoFallo, setEstadoFallo] = useState<{
    clave: string;
    indice: number;
  }>({ clave: claveCandidatos, indice: 0 });

  const indiceActual =
    estadoFallo.clave === claveCandidatos ? estadoFallo.indice : 0;
  const rutaActual = candidatos[indiceActual] ?? null;

  function manejarErrorSprite() {
    setEstadoFallo({
      clave: claveCandidatos,
      indice: indiceActual + 1,
    });
  }

  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-borde bg-superficie-alt text-2xl font-bold text-texto sm:h-24 sm:w-24">
      {rutaActual ? (
        <img
          src={rutaActual}
          alt={`${nombre} (${expresion})`}
          className="h-full w-full object-cover"
          onError={manejarErrorSprite}
        />
      ) : (
        <span aria-hidden="true">{obtenerIniciales(nombre)}</span>
      )}
    </div>
  );
}

function renderizarMetricasRol(metricas: MetricasPorRol) {
  if (metricas.rol === 'guia') {
    return (
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Misiones completadas</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.misionesCompletadas}
          </dd>
        </div>
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Completadas hoy</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.misionesCompletadasHoy}
          </dd>
        </div>
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Días activos</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.diasActivosMisiones}
          </dd>
        </div>
      </dl>
    );
  }

  if (metricas.rol === 'bibliotecaria') {
    return (
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Sesiones de lectura</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.sesionesLectura}
          </dd>
        </div>
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Minutos de lectura</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.minutosTotalesLectura} min
          </dd>
        </div>
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Páginas leídas</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.paginasLeidasTotales}
          </dd>
        </div>
        <div className="rounded-xl border border-borde bg-superficie-alt p-3">
          <dt className="text-xs text-texto-secundario">Libros completados</dt>
          <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
            {metricas.librosCompletados}
          </dd>
        </div>
      </dl>
    );
  }

  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-borde bg-superficie-alt p-3">
        <dt className="text-xs text-texto-secundario">
          Misiones completadas con XP
        </dt>
        <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
          {metricas.misionesCompletadasConXp}
        </dd>
      </div>
      <div className="rounded-xl border border-borde bg-superficie-alt p-3">
        <dt className="text-xs text-texto-secundario">
          Participación en expediciones
        </dt>
        <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
          {metricas.porcentajeParticipacionExpediciones}%
        </dd>
      </div>
    </dl>
  );
}

/** Modal reutilizable con progresión, estadísticas e historial del personaje. */
export function ModalDetallePersonaje({
  personaje,
  abierto,
  origen,
  onCerrar,
}: PropiedadesModalDetallePersonaje) {
  const modalActivo = abierto && personaje !== null;
  const personajeId = personaje?.id ?? null;
  const idBase = useId();
  const idTituloProgresion = `${idBase}-progresion`;
  const idTituloEstadisticas = `${idBase}-estadisticas`;
  const idTituloRol = `${idBase}-rol`;
  const idTituloUltimas = `${idBase}-ultimas`;

  const contexto = useLiveQuery(
    () => {
      if (!modalActivo || personajeId === null) {
        return null;
      }
      return Promise.all([
        db.expediciones.toArray(),
        db.misiones.toArray(),
        db.libros.toArray(),
        db.registrosLectura.toArray(),
      ]).then(([expediciones, misiones, libros, registrosLectura]) => ({
        expediciones,
        misiones,
        libros,
        registrosLectura,
      }));
    },
    [modalActivo, personajeId],
    null,
  );

  const estadisticas = useMemo(() => {
    if (!modalActivo || !personaje || !contexto) {
      return null;
    }
    return calcularEstadisticasPersonaje(personaje, contexto);
  }, [modalActivo, personaje, contexto]);

  const expedicionEnCurso = estadisticas?.expedicionEnCurso;
  const ahoraMs = useRelojReal(modalActivo && Boolean(expedicionEnCurso));

  const tiemposEnCurso = expedicionEnCurso
    ? calcularTiemposExpedicion(
        expedicionEnCurso.iniciadaEn,
        expedicionEnCurso.duracionPlanificadaMs,
        ahoraMs,
      )
    : null;

  const definicion = useMemo(
    () =>
      personaje
        ? personajesContenido.find((item) => item.id === personaje.id)
        : undefined,
    [personaje],
  );

  const expresion = personaje ? obtenerExpresionPersonaje(personaje) : 'neutral';
  const etiquetaRol = personaje
    ? (ETIQUETAS_ROL[personaje.rol] ?? personaje.rol)
    : '';

  return (
    <DialogoModal
      abierto={modalActivo}
      titulo={personaje?.nombre ?? 'Detalle del personaje'}
      descripcion={
        personaje ? `Ficha y estadísticas · ${etiquetaRol}` : undefined
      }
      onCerrar={onCerrar}
      cerrarAlClickFuera
      className="w-[min(94vw,42rem)]"
    >
      {personaje ? (
        <div className="space-y-6">
          {/* 1. Cabecera del personaje */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <RetratoPersonaje
              nombre={personaje.nombre}
              sprite={definicion?.sprite}
              expresion={expresion}
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Insignia tono="neutro">{etiquetaRol}</Insignia>
                {expedicionEnCurso && tiemposEnCurso ? (
                  <Insignia tono="acento" className="gap-1.5 tabular-nums">
                    <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {expedicionEnCurso.actividad}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {tiemposEnCurso.finalizada
                        ? '¡Expedición lista!'
                        : formatearDuracion(
                            tiemposEnCurso.restanteMs,
                            'restante',
                          )}
                    </span>
                  </Insignia>
                ) : null}
              </div>
              {definicion?.descripcion ? (
                <p className="text-sm text-texto-secundario">
                  {definicion.descripcion}
                </p>
              ) : null}
            </div>
          </div>

          {!estadisticas ? (
            <p className="text-sm text-texto-secundario" role="status">
              Cargando estadísticas…
            </p>
          ) : (
            <>
              {/* 2. Doble progresión (OPEN-09) */}
              <section className="space-y-3" aria-labelledby={idTituloProgresion}>
                <h3
                  id={idTituloProgresion}
                  className="text-sm font-semibold text-texto"
                >
                  Progresión
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-3 rounded-xl border border-borde bg-superficie-alt p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-texto-secundario">
                        <Sparkles
                          className="h-3.5 w-3.5 text-xp"
                          aria-hidden="true"
                        />
                        Experiencia (XP)
                      </span>
                      <Insignia tono="xp" className="tabular-nums">
                        Nivel {estadisticas.nivel}
                      </Insignia>
                    </div>
                    <BarraProgreso
                      etiqueta="Avance hacia el siguiente nivel"
                      valor={estadisticas.xpActual}
                      maximo={estadisticas.xpSiguienteNivel}
                      variante="xp"
                      detalle={`${estadisticas.xpActual} / ${estadisticas.xpSiguienteNivel} XP (${estadisticas.porcentajeXp}%)`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-texto-secundario tabular-nums">
                      <span>
                        Faltan {estadisticas.xpFaltante} XP para nivel{' '}
                        {estadisticas.nivel + 1}
                      </span>
                      <span>
                        Total histórico: {estadisticas.xpTotalHistorica} XP
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-borde bg-superficie-alt p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-texto-secundario">
                        <Heart
                          className="h-3.5 w-3.5 text-vinculo"
                          aria-hidden="true"
                        />
                        Vínculo afectivo
                      </span>
                      <Insignia tono="vinculo" className="tabular-nums">
                        Nivel {estadisticas.nivelVinculo}
                      </Insignia>
                    </div>
                    <BarraProgreso
                      etiqueta="Avance del vínculo afectivo"
                      valor={estadisticas.puntosEnNivelActual}
                      maximo={estadisticas.puntosPorNivel}
                      variante="vinculo"
                      detalle={`${estadisticas.puntosEnNivelActual} / ${estadisticas.puntosPorNivel} pts (${estadisticas.porcentajeVinculo}%)`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-texto-secundario tabular-nums">
                      <span>
                        Faltan {estadisticas.puntosFaltantesVinculo} pts para
                        nivel {estadisticas.nivelVinculo + 1}
                      </span>
                      <span>
                        Total acumulado: {estadisticas.puntosVinculoTotales} pts
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* 3. Grilla de estadísticas de expediciones */}
              <section
                className="space-y-3"
                aria-labelledby={idTituloEstadisticas}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3
                    id={idTituloEstadisticas}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-texto"
                  >
                    <Compass
                      className="h-4 w-4 text-acento"
                      aria-hidden="true"
                    />
                    Estadísticas de expediciones
                  </h3>
                  {estadisticas.ultimaExpedicionEn !== undefined ? (
                    <span className="text-xs text-texto-secundario tabular-nums">
                      Última:{' '}
                      {formatearFechaHoraDDMMAAAA(
                        estadisticas.ultimaExpedicionEn,
                      )}
                    </span>
                  ) : null}
                </div>

                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Total
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {estadisticas.totalExpediciones}
                    </dd>
                    <dd className="text-xs text-texto-secundario tabular-nums">
                      {estadisticas.completadas} completadas ·{' '}
                      {estadisticas.interrumpidas} interrumpidas
                      {estadisticas.activas > 0
                        ? ` · ${estadisticas.activas} activa`
                        : ''}
                    </dd>
                  </div>

                  <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-restauracion"
                        aria-hidden="true"
                      />
                      Tasa de finalización
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {estadisticas.tasaFinalizacionPorcentaje}%
                    </dd>
                    <dd className="text-xs text-texto-secundario">
                      Sobre expediciones cerradas
                    </dd>
                  </div>

                  <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Tiempo total
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {formatearDuracionLegible(estadisticas.tiempoTotalMs)}
                    </dd>
                    <dd className="text-xs text-texto-secundario">
                      Tiempo acreditado
                    </dd>
                  </div>

                  <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                      Duración promedio
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {formatearDuracionLegible(
                        estadisticas.duracionPromedioMs,
                      )}
                    </dd>
                    <dd className="text-xs text-texto-secundario">
                      Por expedición cerrada
                    </dd>
                  </div>

                  <div className="col-span-2 rounded-xl border border-borde bg-superficie-alt p-3 sm:col-span-2">
                    <dt className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      Expedición más larga
                    </dt>
                    <dd className="mt-1 text-lg font-bold tabular-nums text-texto">
                      {formatearDuracionLegible(
                        estadisticas.expedicionMasLargaMs,
                      )}
                    </dd>
                    <dd className="text-xs text-texto-secundario">
                      Mayor sesión acreditada
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-borde bg-superficie p-3">
                  <p className="mb-2 text-xs font-medium text-texto-secundario">
                    Recursos aportados en expediciones
                  </p>
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <dt className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                        <Sparkles
                          className="h-3.5 w-3.5 text-xp"
                          aria-hidden="true"
                        />
                        XP
                      </dt>
                      <dd className="mt-0.5 text-base font-semibold tabular-nums text-texto">
                        {estadisticas.xpGeneradaExpediciones}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                        <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                        Monedas
                      </dt>
                      <dd className="mt-0.5 text-base font-semibold tabular-nums text-texto">
                        {estadisticas.monedasGeneradasExpediciones}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                        <Package className="h-3.5 w-3.5" aria-hidden="true" />
                        Materiales
                      </dt>
                      <dd className="mt-0.5 text-base font-semibold tabular-nums text-texto">
                        {estadisticas.materialesGeneradosExpediciones}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                        <Heart
                          className="h-3.5 w-3.5 text-vinculo"
                          aria-hidden="true"
                        />
                        Vínculo
                      </dt>
                      <dd className="mt-0.5 text-base font-semibold tabular-nums text-texto">
                        {estadisticas.vinculoGeneradoExpediciones}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* 4. Sección específica de rol */}
              <section
                className="space-y-3"
                aria-labelledby={idTituloRol}
              >
                <h3
                  id={idTituloRol}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-texto"
                >
                  {estadisticas.metricasRol.rol === 'bibliotecaria' ? (
                    <BookOpen
                      className="h-4 w-4 text-restauracion"
                      aria-hidden="true"
                    />
                  ) : (
                    <Users
                      className="h-4 w-4 text-acento"
                      aria-hidden="true"
                    />
                  )}
                  {TITULO_SECCION_ROL[estadisticas.metricasRol.rol]}
                </h3>
                {renderizarMetricasRol(estadisticas.metricasRol)}
              </section>

              {/* 5. Últimas expediciones */}
              <section
                className="space-y-3"
                aria-labelledby={idTituloUltimas}
              >
                <h3
                  id={idTituloUltimas}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-texto"
                >
                  <History
                    className="h-4 w-4 text-texto-secundario"
                    aria-hidden="true"
                  />
                  Últimas expediciones
                </h3>
                {estadisticas.ultimasExpediciones.length === 0 ? (
                  <p className="rounded-xl border border-borde bg-superficie-alt p-4 text-sm text-texto-secundario">
                    Todavía no participó en ninguna expedición.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {estadisticas.ultimasExpediciones.map(
                      (expedicion, indice) => {
                        const etiquetaEstado =
                          ETIQUETA_ESTADO_EXPEDICION[expedicion.estado];
                        const duracionMs =
                          expedicion.estado === 'activa'
                            ? expedicion.duracionPlanificadaMs
                            : calcularDuracionAcreditableExpedicionMs(
                                expedicion,
                              );
                        const fechaTexto = formatearFechaHoraDDMMAAAA(
                          expedicion.finalizadaEn ?? expedicion.iniciadaEn,
                        );

                        return (
                          <li
                            key={
                              expedicion.id ??
                              `${expedicion.iniciadaEn}-${expedicion.actividad}-${indice}`
                            }
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borde bg-superficie-alt px-3.5 py-2.5"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="truncate text-sm font-medium text-texto">
                                {expedicion.actividad}
                              </p>
                              <p className="text-xs text-texto-secundario tabular-nums">
                                {fechaTexto || 'Fecha sin registrar'} ·{' '}
                                {formatearDuracionLegible(duracionMs)}
                                {expedicion.estado === 'activa'
                                  ? ' planificados'
                                  : ''}
                              </p>
                            </div>
                            <Insignia tono={etiquetaEstado.tono}>
                              {etiquetaEstado.texto}
                            </Insignia>
                          </li>
                        );
                      },
                    )}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* 6. Pie con acciones */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-borde pt-4">
            {origen === 'pueblo' ? (
              <a
                href="#/aventureros"
                onClick={onCerrar}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto transition-colors hover:border-acento"
              >
                Ver todos en Aventureros
              </a>
            ) : null}
            <a
              href={`#/expedicion?personajeId=${encodeURIComponent(personaje.id)}`}
              onClick={onCerrar}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-acento px-4 py-2 text-sm font-semibold text-acento-texto transition-opacity hover:opacity-90"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              Enviar a expedición
            </a>
          </div>
        </div>
      ) : null}
    </DialogoModal>
  );
}
