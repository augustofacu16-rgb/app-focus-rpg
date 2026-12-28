import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bell,
  BookOpen,
  Clapperboard,
  Coins,
  Compass,
  ImageOff,
  ListTodo,
  MessageSquare,
  Package,
  Sparkles,
  Swords,
  UserRoundPen,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import campanaContenido from '../../content/campana.json';
import dialogos from '../../content/dialogos.json';
import edificiosContenido from '../../content/edificios.json';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import {
  marcarEventosVistos,
  registrarBienvenidaDiaria,
} from '../../db/operaciones';
import { calcularEstadoBiblioteca } from '../../domain/biblioteca';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import { interpolarNombreJugador } from '../../domain/interpolacionTexto';
import { obtenerProgresoVinculo } from '../../domain/progresion';
import type { Personaje } from '../../domain/tipos';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { Insignia } from '../../ui/componentes/Insignia';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import {
  CajaDialogo,
  type LineaDialogo,
} from '../../ui/contenedores/CajaDialogo';
import { useCinematica } from '../../ui/contenedores/contextoCinematica';
import { resolverCandidatosSprite } from '../../ui/contenedores/resolucionAssets';
import {
  calcularTiemposExpedicion,
  type EstadoPermisoNotificacion,
  formatearDuracion,
  obtenerEstadoPermisoNotificacion,
  useRelojReal,
} from '../expediciones/relojExpedicion';
import { AsistentePlanificacion } from '../misiones/AsistentePlanificacion';
import { ModalDetallePersonaje } from '../personajes/ModalDetallePersonaje';
import { DialogoNombreJugador } from './DialogoNombreJugador';
import { PanelMisionesDia } from './PanelMisionesDia';
import { obtenerMisionesDelDia } from './misionesDelDia';

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

const ORDEN_PERSONAJES: Record<string, number> = {
  guia: 0,
  aventurera: 1,
  bibliotecaria: 2,
};

const ETAPA_BIBLIOTECA: Record<string, string> = {
  danada: '1/3',
  parcial: '2/3',
  recuperada: '3/3',
};

const EXPRESION_BIENVENIDA: Record<string, string> = {
  guia: 'feliz',
  aventurera: 'concentrada',
  bibliotecaria: 'neutral',
};

const ETIQUETAS_PERMISO: Record<EstadoPermisoNotificacion, string> = {
  permitidas: 'Permitidas en este navegador',
  denegadas: 'Bloqueadas por el navegador',
  sin_configurar: 'Sin configurar',
  no_disponible: 'No disponibles en este dispositivo',
};

const CLASE_HOTSPOT =
  'absolute inline-flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-xl border border-borde/80 bg-superficie/50 px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap text-texto shadow-sm backdrop-blur-xs transition-colors duration-150 hover:border-acento hover:bg-superficie hover:shadow-md focus-visible:border-acento focus-visible:bg-superficie';

interface AvisoEvento {
  id: string;
  titulo: string;
  detalle: string;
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

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

interface PropiedadesAvatarBarra {
  nombre: string;
  sprite?: string;
  expresion: string;
}

function AvatarPersonajeBarra({
  nombre,
  sprite,
  expresion,
}: PropiedadesAvatarBarra) {
  const candidatos = resolverCandidatosSprite(sprite, expresion);
  const claveCandidatos = candidatos.join('|');
  const [estadoFallo, setEstadoFallo] = useState<{
    clave: string;
    indice: number;
  }>({ clave: claveCandidatos, indice: 0 });

  const indiceActual =
    estadoFallo.clave === claveCandidatos ? estadoFallo.indice : 0;
  const rutaActual = candidatos[indiceActual] ?? null;

  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie text-xs font-bold text-texto sm:h-10 sm:w-10">
      {rutaActual ? (
        <img
          src={rutaActual}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-top"
          onError={() =>
            setEstadoFallo({
              clave: claveCandidatos,
              indice: indiceActual + 1,
            })
          }
        />
      ) : (
        <span aria-hidden="true">{obtenerIniciales(nombre)}</span>
      )}
    </span>
  );
}

/** Vista inmersiva del pueblo sobre escena panorámica con HUD flotante y navegación directa. */
export function VistaPueblo() {
  const biblioteca = useLiveQuery(() => db.edificios.get('biblioteca'));
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const recursos = useLiveQuery(() => db.recursos.get('principal'));
  const estadoJugador = useLiveQuery(() => db.estadoJugador.get('principal'));
  const misiones = useLiveQuery(() => db.misiones.toArray());
  const expedicionActiva = useLiveQuery(() =>
    db.expediciones.where('estado').equals('activa').first(),
  );
  const progresoCampana = useLiveQuery(() => db.progresoCampana.toArray());
  const paginasLeidasBiblioteca = useLiveQuery(async () => {
    const registros = await db.registrosLectura.toArray();
    return registros.reduce(
      (acum, registro) => acum + Math.max(0, registro.paginasLeidas),
      0,
    );
  });

  const ahoraMs = useRelojReal(Boolean(expedicionActiva));
  const { mostrarAviso } = useAvisos();
  const { reproducirCinematica } = useCinematica();

  const refScroller = useRef<HTMLDivElement>(null);
  const [fondoFallido, setFondoFallido] = useState(false);
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [notificacionesAbiertas, setNotificacionesAbiertas] = useState(false);
  const [panelMisionesAbierto, setPanelMisionesAbierto] = useState(false);
  const [asistentePlanificacionAbierto, setAsistentePlanificacionAbierto] =
    useState(false);
  const [nombreOmitidoSesion, setNombreOmitidoSesion] = useState(false);
  const [dialogoEditarNombreAbierto, setDialogoEditarNombreAbierto] =
    useState(false);
  const [personajeDetalleId, setPersonajeDetalleId] = useState<string | null>(
    null,
  );
  const [permisoNotificacion, setPermisoNotificacion] =
    useState<EstadoPermisoNotificacion>(() =>
      obtenerEstadoPermisoNotificacion(),
    );
  const [avisoPermiso, setAvisoPermiso] = useState<string | null>(null);

  const hoyISO = obtenerFechaLocalISO();

  const cargando =
    biblioteca === undefined ||
    personajes === undefined ||
    recursos === undefined ||
    estadoJugador === undefined ||
    misiones === undefined;

  useEffect(() => {
    if (cargando) {
      return;
    }
    const idCuadro = window.requestAnimationFrame(() => {
      const el = refScroller.current;
      if (!el) {
        return;
      }
      el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
    });
    return () => window.cancelAnimationFrame(idCuadro);
  }, [cargando]);

  const definicionBiblioteca = edificiosContenido.find(
    (edificio) => edificio.id === 'biblioteca',
  );
  const estadoActual = biblioteca?.estadoVisual ?? 'danada';
  const infoEstado = definicionBiblioteca?.estados[estadoActual];
  const etapaBiblioteca = ETAPA_BIBLIOTECA[estadoActual] ?? '1/3';

  const progresoBiblioteca = useMemo(
    () =>
      calcularEstadoBiblioteca(
        biblioteca?.minutosTotales ?? 0,
        biblioteca?.librosCompletados ?? 0,
        undefined,
        paginasLeidasBiblioteca ?? 0,
      ),
    [
      biblioteca?.minutosTotales,
      biblioteca?.librosCompletados,
      paginasLeidasBiblioteca,
    ],
  );

  const personajesOrdenados = useMemo(
    () => (personajes ? ordenarPersonajes(personajes) : []),
    [personajes],
  );

  const personajeDetalle = useMemo(
    () =>
      personajesOrdenados.find((pj) => pj.id === personajeDetalleId) ?? null,
    [personajesOrdenados, personajeDetalleId],
  );

  const personajesEnBarra = useMemo(() => {
    if (!expedicionActiva) {
      return personajesOrdenados;
    }
    const idsEnExpedicion = new Set(expedicionActiva.personajesIds);
    return personajesOrdenados.filter((pj) => idsEnExpedicion.has(pj.id));
  }, [expedicionActiva, personajesOrdenados]);

  const nombreJugador = estadoJugador?.nombreJugador;

  const lineasBienvenida = useMemo<LineaDialogo[]>(() => {
    return dialogos.bienvenida.map((linea) => {
      const def = personajesContenido.find(
        (pj) => pj.id === linea.personajeId,
      );
      return {
        hablante: def?.nombre ?? linea.personajeId,
        texto: interpolarNombreJugador(linea.texto, nombreJugador),
        rol: def ? (ETIQUETAS_ROL[def.rol] ?? def.rol) : undefined,
        sprite: def?.sprite,
        expresion: EXPRESION_BIENVENIDA[linea.personajeId] ?? 'neutral',
      };
    });
  }, [nombreJugador]);

  const mostrarBienvenidaDiaria =
    estadoJugador !== undefined &&
    estadoJugador?.ultimaBienvenidaFecha !== hoyISO;

  const resumenMisionesHoy = useMemo(
    () => obtenerMisionesDelDia(misiones ?? [], hoyISO),
    [misiones, hoyISO],
  );
  const nivelesSuperadosCampana = useMemo(
    () =>
      (progresoCampana ?? []).filter((progreso) => progreso.superado).length,
    [progresoCampana],
  );
  const totalNivelesCampana = campanaContenido.length;

  const avisosPendientes = useMemo<AvisoEvento[]>(() => {
    const vistos = new Set(estadoJugador?.eventosVistosIds ?? []);
    const lista: AvisoEvento[] = [];

    if (estadoActual === 'parcial') {
      const id = 'biblioteca-parcial';
      if (!vistos.has(id)) {
        lista.push({
          id,
          titulo: 'Biblioteca parcialmente restaurada',
          detalle:
            'Tus lecturas devolvieron la luz a las primeras estanterías.',
        });
      }
    } else if (estadoActual === 'recuperada') {
      const id = 'biblioteca-recuperada';
      if (!vistos.has(id)) {
        lista.push({
          id,
          titulo: 'Biblioteca recuperada',
          detalle:
            'El edificio alcanzó su restauración completa gracias a tu constancia.',
        });
      }
    }

    for (const pj of personajesOrdenados) {
      if (pj.nivel >= 2) {
        const id = `nivel-${pj.id}-${pj.nivel}`;
        if (!vistos.has(id)) {
          lista.push({
            id,
            titulo: `${pj.nombre} alcanzó el nivel ${pj.nivel}`,
            detalle: 'Su experiencia continúa creciendo con tus objetivos.',
          });
        }
      }
      if (pj.nivelVinculo >= 1) {
        const id = `vinculo-${pj.id}-${pj.nivelVinculo}`;
        if (!vistos.has(id)) {
          lista.push({
            id,
            titulo: `Nuevo nivel de vínculo con ${pj.nombre}`,
            detalle: `Ahora comparten el nivel afectivo ${pj.nivelVinculo}.`,
          });
        }
      }
    }

    return lista;
  }, [estadoJugador?.eventosVistosIds, estadoActual, personajesOrdenados]);

  const tiemposActiva = expedicionActiva
    ? calcularTiemposExpedicion(
        expedicionActiva.iniciadaEn,
        expedicionActiva.duracionPlanificadaMs,
        ahoraMs,
      )
    : null;

  const textoRelojActiva = tiemposActiva
    ? tiemposActiva.finalizada
      ? '¡Expedición lista!'
      : formatearDuracion(tiemposActiva.restanteMs, 'restante')
    : '';

  function manejarPlanificarMisiones() {
    setDialogoAbierto(false);
    setAsistentePlanificacionAbierto(true);
  }

  async function manejarContinuarEnPueblo() {
    setDialogoAbierto(false);
    await registrarBienvenidaDiaria(hoyISO);
    mostrarAviso({
      titulo: '¡Buen comienzo!',
      detalle: 'Bienvenida diaria registrada. ¡Buen enfoque hoy!',
      tono: 'info',
    });
  }

  function manejarVerCinematicaDemo() {
    setDialogoAbierto(false);
    const iniciada = reproducirCinematica('intro-demo');
    if (!iniciada) {
      mostrarAviso({
        titulo: 'Cinemática no disponible',
        detalle: 'No se pudo iniciar la cinemática inicial en este momento.',
        tono: 'alerta',
      });
    }
  }

  async function manejarDescartarAvisos() {
    setNotificacionesAbiertas(false);
    await marcarEventosVistos(avisosPendientes.map((aviso) => aviso.id));
    mostrarAviso({
      titulo: 'Progreso actualizado',
      detalle: 'Avisos marcados como leídos.',
      tono: 'info',
    });
  }

  async function manejarSolicitarPermisoNotificacion() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermisoNotificacion('no_disponible');
      setAvisoPermiso(
        'Este navegador no admite notificaciones de escritorio.',
      );
      return;
    }

    try {
      await Notification.requestPermission();
      const nuevoEstado = obtenerEstadoPermisoNotificacion();
      setPermisoNotificacion(nuevoEstado);
      setAvisoPermiso(`Estado actualizado: ${ETIQUETAS_PERMISO[nuevoEstado]}.`);
    } catch {
      setAvisoPermiso('No se pudo solicitar el permiso de notificaciones.');
    }
  }

  const mostrarCapturaInicialNombre =
    !cargando &&
    !estadoJugador?.nombreJugador?.trim() &&
    !nombreOmitidoSesion &&
    !dialogoAbierto &&
    !notificacionesAbiertas &&
    !panelMisionesAbierto &&
    !asistentePlanificacionAbierto &&
    !dialogoEditarNombreAbierto &&
    personajeDetalleId === null;

  const modoDialogoNombre: 'inicial' | 'edicion' = dialogoEditarNombreAbierto
    ? 'edicion'
    : 'inicial';
  const dialogoNombreAbierto =
    dialogoEditarNombreAbierto || mostrarCapturaInicialNombre;

  return (
    <section
      aria-label="Pueblo"
      className="relative h-full w-full overflow-hidden select-none"
    >
      <h1 className="sr-only">Pueblo</h1>

      {cargando ? (
        <div className="flex h-full w-full items-center justify-center bg-superficie-alt p-4">
          <p className="text-sm font-medium text-texto-secundario" role="status">
            Cargando el pueblo…
          </p>
        </div>
      ) : (
        <>
          <div
            ref={refScroller}
            className="escena-panoramica-scroller h-full w-full overflow-x-auto overflow-y-hidden"
          >
            <div className="escena-panoramica-lienzo">
              {!fondoFallido ? (
                <img
                  src="/assets/fondos/pueblo_principal.webp"
                  alt="Vista panorámica del pueblo"
                  className="h-full w-full object-cover"
                  onError={() => setFondoFallido(true)}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-superficie-alt p-6 text-center">
                  <ImageOff
                    className="h-8 w-8 text-texto-secundario"
                    aria-hidden="true"
                  />
                  <p className="text-base font-semibold text-texto">Pueblo</p>
                  <p className="text-sm text-texto-secundario">
                    No se pudo cargar la ilustración panorámica del pueblo.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPanelMisionesAbierto(true)}
                style={{ left: '32%', top: '74%' }}
                aria-label={
                  resumenMisionesHoy.pendientes > 0
                    ? `Misiones del día (${resumenMisionesHoy.pendientes} pendientes)`
                    : `Misiones del día (${resumenMisionesHoy.completadas} de ${resumenMisionesHoy.completadas + resumenMisionesHoy.pendientes} completadas)`
                }
                className={CLASE_HOTSPOT}
              >
                <ListTodo
                  className="h-4 w-4 shrink-0 text-acento"
                  aria-hidden="true"
                />
                <span>Misiones</span>
                <span
                  aria-hidden="true"
                  className="rounded bg-superficie-alt px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-texto-secundario"
                >
                  {resumenMisionesHoy.pendientes > 0
                    ? resumenMisionesHoy.pendientes
                    : `${resumenMisionesHoy.completadas}/${resumenMisionesHoy.completadas + resumenMisionesHoy.pendientes}`}
                </span>
              </button>

              <a
                href="#/aventureros"
                style={{ left: '14%', top: '54%' }}
                className={CLASE_HOTSPOT}
              >
                <Users
                  className="h-4 w-4 shrink-0 text-acento"
                  aria-hidden="true"
                />
                <span>Aventureros</span>
              </a>

              <a
                href="#/biblioteca"
                style={{ left: '81%', top: '53%' }}
                className={CLASE_HOTSPOT}
              >
                <BookOpen
                  className="h-4 w-4 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <span>Biblioteca</span>
                <span className="rounded bg-superficie-alt px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-texto-secundario">
                  {etapaBiblioteca}
                </span>
              </a>

              <a
                href="#/expedicion"
                style={{ left: '50%', top: '41%' }}
                className={CLASE_HOTSPOT}
              >
                <Compass
                  className="h-4 w-4 shrink-0 text-xp"
                  aria-hidden="true"
                />
                <span>Expedición</span>
              </a>

              <a
                href="#/campana"
                style={{ left: '67%', top: '72%' }}
                aria-label={`Campaña (${nivelesSuperadosCampana} de ${totalNivelesCampana} niveles superados)`}
                className={CLASE_HOTSPOT}
              >
                <Swords
                  className="h-4 w-4 shrink-0 text-racha"
                  aria-hidden="true"
                />
                <span>Campaña</span>
                <span
                  aria-hidden="true"
                  className="rounded bg-superficie-alt px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-texto-secundario"
                >
                  {nivelesSuperadosCampana}/{totalNivelesCampana}
                </span>
              </a>
            </div>
          </div>

          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-2 pt-2 sm:px-4 sm:pt-3">
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2.5">
              <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-borde/80 bg-superficie/80 px-2.5 py-1.5 backdrop-blur-md sm:px-3 sm:py-2">
                <Coins
                  className="h-4 w-4 shrink-0 text-acento"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Monedas
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {recursos?.monedas ?? 0}
                  </p>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-borde/80 bg-superficie/80 px-2.5 py-1.5 backdrop-blur-md sm:px-3 sm:py-2">
                <Package
                  className="h-4 w-4 shrink-0 text-texto-secundario"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Materiales
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {recursos?.materiales ?? 0}
                  </p>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-borde/80 bg-superficie/80 px-2.5 py-1.5 backdrop-blur-md sm:px-3 sm:py-2">
                <ListTodo
                  className="h-4 w-4 shrink-0 text-xp"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Misiones de hoy
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {resumenMisionesHoy.completadas} /{' '}
                    {resumenMisionesHoy.completadas +
                      resumenMisionesHoy.pendientes}
                  </p>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-borde/80 bg-superficie/80 px-2.5 py-1.5 backdrop-blur-md sm:px-3 sm:py-2">
                <BookOpen
                  className="h-4 w-4 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Biblioteca ({etapaBiblioteca})
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {progresoBiblioteca.porcentajeProgreso}%
                  </p>
                </div>
              </div>
            </div>

            {expedicionActiva && tiemposActiva ? (
              <div className="mt-2 flex justify-center">
                <a
                  href="#/expedicion"
                  className="pointer-events-auto inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-acento bg-superficie/92 px-3.5 py-1.5 text-xs font-semibold text-texto shadow-md backdrop-blur-md transition-colors hover:bg-superficie sm:text-sm"
                >
                  <Compass
                    className="h-4 w-4 shrink-0 text-acento"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    En expedición: {expedicionActiva.actividad} ·{' '}
                    <span className="tabular-nums text-acento">
                      {textoRelojActiva}
                    </span>
                  </span>
                </a>
              </div>
            ) : null}
          </header>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-end gap-2 px-2 pb-2 sm:px-4 sm:pb-3">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="Editar nombre del protagonista"
                onClick={() => setDialogoEditarNombreAbierto(true)}
                className="relative inline-flex min-h-11 min-w-11 h-11 w-11 items-center justify-center rounded-full border border-borde bg-superficie/85 text-texto shadow-md backdrop-blur-md transition-colors hover:border-acento hover:bg-superficie sm:h-12 sm:w-12"
              >
                <UserRoundPen className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Abrir diálogos del pueblo"
                onClick={() => setDialogoAbierto(true)}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-borde bg-superficie/85 text-texto shadow-md backdrop-blur-md transition-colors hover:border-acento hover:bg-superficie sm:h-12 sm:w-12"
              >
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
                {mostrarBienvenidaDiaria ? (
                  <span
                    aria-label="Nuevo saludo disponible"
                    className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-acento ring-2 ring-superficie"
                  />
                ) : null}
              </button>

              <button
                type="button"
                aria-label="Abrir notificaciones"
                onClick={() => setNotificacionesAbiertas(true)}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-borde bg-superficie/85 text-texto shadow-md backdrop-blur-md transition-colors hover:border-acento hover:bg-superficie sm:h-12 sm:w-12"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {avisosPendientes.length > 0 ? (
                  <span className="absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-vinculo px-1 text-[11px] font-bold tabular-nums text-acento-texto ring-2 ring-superficie">
                    {avisosPendientes.length}
                  </span>
                ) : null}
              </button>
            </div>

            <nav
              aria-label="Equipo en el pueblo"
              className={[
                'pointer-events-auto mx-auto w-full rounded-2xl border border-borde bg-superficie px-2 py-1.5 shadow-lg sm:px-3 sm:py-2',
                personajesEnBarra.length > 3 ? 'max-w-3xl' : 'max-w-xl',
              ].join(' ')}
            >
              {expedicionActiva ? (
                <p className="mb-1 text-center text-[11px] font-semibold uppercase tracking-wide text-acento">
                  En expedición
                </p>
              ) : null}
              <ul
                className={[
                  'grid gap-1.5 sm:gap-2',
                  personajesEnBarra.length === 1
                    ? 'grid-cols-1'
                    : personajesEnBarra.length === 2
                      ? 'grid-cols-2'
                      : personajesEnBarra.length === 3
                        ? 'grid-cols-3'
                        : personajesEnBarra.length === 4
                          ? 'grid-cols-2 sm:grid-cols-4'
                          : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5',
                ].join(' ')}
              >
                {personajesEnBarra.map((pj) => {
                  const sprite = personajesContenido.find(
                    (def) => def.id === pj.id,
                  )?.sprite;
                  const progresoVinculo = obtenerProgresoVinculo(
                    pj.puntosVinculo,
                  );

                  return (
                    <li key={pj.id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setPersonajeDetalleId(pj.id)}
                        aria-label={`Ver estadísticas detalladas de ${pj.nombre}`}
                        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border border-borde bg-superficie-alt px-2 py-1.5 text-left text-texto transition-colors hover:border-acento"
                      >
                        <AvatarPersonajeBarra
                          nombre={pj.nombre}
                          sprite={sprite}
                          expresion={obtenerExpresionPersonaje(pj)}
                        />
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-xs font-semibold text-texto sm:text-sm">
                            {pj.nombre}
                          </p>
                          <p className="truncate text-[11px] tabular-nums text-texto-secundario">
                            Nv. {pj.nivel} · Vínc. {progresoVinculo.nivelVinculo}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        </>
      )}

      <DialogoModal
        abierto={dialogoAbierto}
        titulo="Diálogos del pueblo"
        descripcion={
          mostrarBienvenidaDiaria
            ? 'Primera sesión de hoy: saludá a tu equipo antes de empezar.'
            : 'Volvé a leer la bienvenida de tu equipo cuando quieras.'
        }
        onCerrar={() => setDialogoAbierto(false)}
      >
        <div className="space-y-4">
          {lineasBienvenida.length > 0 ? (
            <CajaDialogo
              lineas={lineasBienvenida}
              nombreJugador={nombreJugador}
              tituloResumen="Saludo diario del pueblo"
              onFinalizar={
                mostrarBienvenidaDiaria
                  ? () => void manejarContinuarEnPueblo()
                  : undefined
              }
            />
          ) : null}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={manejarPlanificarMisiones}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90"
            >
              <ListTodo className="h-4 w-4" aria-hidden="true" />
              Planificar misiones
            </button>
            <button
              type="button"
              onClick={manejarVerCinematicaDemo}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
            >
              <Clapperboard className="h-4 w-4 shrink-0 text-acento" aria-hidden="true" />
              Ver cinemática inicial (demo)
            </button>
            <button
              type="button"
              onClick={() => void manejarContinuarEnPueblo()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
            >
              Continuar en el pueblo
            </button>
          </div>
        </div>
      </DialogoModal>

      <DialogoModal
        abierto={notificacionesAbiertas}
        titulo="Notificaciones"
        descripcion={`Biblioteca: ${infoEstado?.etiqueta ?? estadoActual} (${etapaBiblioteca})`}
        onCerrar={() => setNotificacionesAbiertas(false)}
      >
        <div className="space-y-4">
          {expedicionActiva && tiemposActiva ? (
            <div className="space-y-2 rounded-xl border border-acento bg-superficie-alt p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-texto">
                  Expedición en curso
                </p>
                <Insignia tono="acento">{textoRelojActiva}</Insignia>
              </div>
              <p className="text-sm text-texto-secundario">
                {expedicionActiva.actividad}
              </p>
              <a
                href="#/expedicion"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-acento bg-superficie px-3.5 text-sm font-medium text-acento hover:opacity-90"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Ver expedición
              </a>
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-texto">
                <Sparkles className="h-4 w-4 text-acento" aria-hidden="true" />
                Novedades de tu progreso
              </h3>
              {avisosPendientes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void manejarDescartarAvisos()}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-3 text-sm font-medium text-texto hover:border-acento"
                >
                  Marcar como visto
                </button>
              ) : null}
            </div>

            {avisosPendientes.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {avisosPendientes.map((aviso) => (
                  <li
                    key={aviso.id}
                    className="rounded-lg border border-borde bg-superficie-alt p-3"
                  >
                    <p className="font-semibold text-texto">{aviso.titulo}</p>
                    <p className="text-texto-secundario">{aviso.detalle}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-borde bg-superficie-alt p-3 text-sm text-texto-secundario">
                No tenés novedades pendientes por revisar.
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-borde pt-3">
            <h3 className="text-sm font-semibold text-texto">
              Notificaciones del navegador
            </h3>
            <p className="text-xs text-texto-secundario">
              Estado actual: {ETIQUETAS_PERMISO[permisoNotificacion]}.
            </p>
            {permisoNotificacion === 'sin_configurar' ? (
              <button
                type="button"
                onClick={() => void manejarSolicitarPermisoNotificacion()}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento"
              >
                Permitir avisos de fin de expedición
              </button>
            ) : null}
            {avisoPermiso ? (
              <p role="status" className="text-xs font-medium text-texto">
                {avisoPermiso}
              </p>
            ) : null}
          </div>
        </div>
      </DialogoModal>

      <ModalDetallePersonaje
        personaje={personajeDetalle}
        abierto={personajeDetalle !== null}
        origen="pueblo"
        onCerrar={() => setPersonajeDetalleId(null)}
      />

      <PanelMisionesDia
        abierto={panelMisionesAbierto}
        misiones={misiones ?? []}
        hoyISO={hoyISO}
        onCerrar={() => setPanelMisionesAbierto(false)}
      />

      <AsistentePlanificacion
        abierto={asistentePlanificacionAbierto}
        nombreJugador={nombreJugador}
        registrarBienvenidaAlConfirmar={mostrarBienvenidaDiaria}
        hoyISO={hoyISO}
        onCerrar={() => setAsistentePlanificacionAbierto(false)}
      />

      <DialogoNombreJugador
        abierto={dialogoNombreAbierto}
        modo={modoDialogoNombre}
        nombreActual={estadoJugador?.nombreJugador}
        onCerrar={() => {
          if (modoDialogoNombre === 'inicial') {
            setNombreOmitidoSesion(true);
          }
          setDialogoEditarNombreAbierto(false);
        }}
        onGuardado={(nombreLimpio) => {
          mostrarAviso({
            titulo:
              modoDialogoNombre === 'inicial'
                ? `¡Bienvenido/a, ${nombreLimpio}!`
                : 'Nombre actualizado',
            detalle:
              modoDialogoNombre === 'inicial'
                ? 'Tu nombre se guardó en este dispositivo.'
                : `Ahora tus compañeros te llamarán ${nombreLimpio}.`,
            tono: 'exito',
          });
        }}
      />
    </section>
  );
}
