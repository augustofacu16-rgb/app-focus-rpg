import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatearFechaDDMMAAAA } from '../../domain/fechas';
import type { Libro, RegistroLectura } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { Insignia } from '../../ui/componentes/Insignia';
import { formatearDuracion } from '../expediciones/relojExpedicion';
import {
  ConfirmarEliminacionContenido,
  type DatosFormularioLibro,
  type DatosFormularioSesion,
  FormularioCompletarLibroContenido,
  FormularioLibroContenido,
  FormularioSesionLecturaContenido,
} from './DialogosBiblioteca';
import {
  formatearFechaLocalCorta,
  ordenarSesionesPorReciente,
} from './portadas';
import {
  type SesionLecturaCronometrada,
  calcularEstadoTemporizadorLectura,
} from './temporizadorLectura';

export interface PropiedadesModalCatalogoLibros {
  abierto: boolean;
  libros: Libro[];
  sesionesPorLibro: Map<number, RegistroLectura[]>;
  temporizadorActivo?: SesionLecturaCronometrada | null;
  ahoraMs?: number;
  onIniciarTemporizador?: (libroId: number, duracionMin?: number) => void;
  onDescartarTemporizador?: () => void;
  registroCronometradoPendiente?: { libroId: number; minutos: number } | null;
  onConsumirRegistroCronometrado?: () => void;
  onCerrar: () => void;
  onCrearLibro: (datos: DatosFormularioLibro) => Promise<void>;
  onEditarLibro: (libro: Libro, datos: DatosFormularioLibro) => Promise<void>;
  onRegistrarSesion: (
    libro: Libro,
    datos: DatosFormularioSesion,
  ) => Promise<void>;
  onEditarSesion: (
    libro: Libro,
    sesion: RegistroLectura,
    datos: DatosFormularioSesion,
  ) => Promise<void>;
  onCompletarLibro: (libro: Libro, notaFinal?: string) => Promise<void>;
  onEliminarLibro: (libro: Libro) => Promise<void>;
  onEliminarSesion: (libro: Libro, sesion: RegistroLectura) => Promise<void>;
}

type FiltroCatalogo = 'leyendo' | 'completado' | 'todos';

type VistaModalCatalogo =
  | { tipo: 'lista' }
  | { tipo: 'detalle'; libroId: number }
  | { tipo: 'crear-libro' }
  | { tipo: 'registrar-sesion'; libroId: number }
  | { tipo: 'editar-libro'; libroId: number }
  | { tipo: 'completar-libro'; libroId: number }
  | { tipo: 'eliminar-libro'; libroId: number }
  | { tipo: 'editar-sesion'; libroId: number; sesionId: number }
  | { tipo: 'eliminar-sesion'; libroId: number; sesionId: number };

/**
 * Modal unificado del catálogo de libros y su flujo de detalle/progreso
 * dentro de un único `<dialog>` nativo, evitando apilar modales.
 */
export function ModalCatalogoLibros({
  abierto,
  libros,
  sesionesPorLibro,
  temporizadorActivo = null,
  ahoraMs,
  onIniciarTemporizador,
  onDescartarTemporizador,
  registroCronometradoPendiente = null,
  onConsumirRegistroCronometrado,
  onCerrar,
  onCrearLibro,
  onEditarLibro,
  onRegistrarSesion,
  onEditarSesion,
  onCompletarLibro,
  onEliminarLibro,
  onEliminarSesion,
}: PropiedadesModalCatalogoLibros) {
  const idBusqueda = useId();
  const idFiltroGrupo = useId();
  const refVolverDetalle = useRef<HTMLButtonElement>(null);
  const tipoVistaAnteriorRef = useRef<VistaModalCatalogo['tipo']>('lista');

  const [vista, setVista] = useState<VistaModalCatalogo>({ tipo: 'lista' });
  const [abiertoPrevio, setAbiertoPrevio] = useState(abierto);
  const [pendientePrevio, setPendientePrevio] = useState<{
    libroId: number;
    minutos: number;
  } | null>(null);
  const [minutosPrefillSesion, setMinutosPrefillSesion] = useState<
    number | undefined
  >(undefined);
  const [filtroEstado, setFiltroEstado] = useState<FiltroCatalogo>('leyendo');
  const [busqueda, setBusqueda] = useState('');
  const [portadasFallidas, setPortadasFallidas] = useState<
    Record<string, boolean>
  >({});

  // Sincronizar apertura/cierre y flujo cronometrado pendiente sin usar setState en useEffect.
  if (abierto !== abiertoPrevio) {
    setAbiertoPrevio(abierto);
    if (!abierto) {
      setVista({ tipo: 'lista' });
      setMinutosPrefillSesion(undefined);
      setPendientePrevio(null);
    } else if (
      registroCronometradoPendiente &&
      libros.some((l) => l.id === registroCronometradoPendiente.libroId)
    ) {
      setVista({
        tipo: 'registrar-sesion',
        libroId: registroCronometradoPendiente.libroId,
      });
      setMinutosPrefillSesion(registroCronometradoPendiente.minutos);
      setPendientePrevio(registroCronometradoPendiente);
    }
  } else if (abierto && registroCronometradoPendiente !== pendientePrevio) {
    setPendientePrevio(registroCronometradoPendiente);
    if (
      registroCronometradoPendiente &&
      libros.some((l) => l.id === registroCronometradoPendiente.libroId)
    ) {
      setVista({
        tipo: 'registrar-sesion',
        libroId: registroCronometradoPendiente.libroId,
      });
      setMinutosPrefillSesion(registroCronometradoPendiente.minutos);
    }
  }

  // Derivar vista efectiva para evitar errores si un libro o sesión dejó de existir.
  const { vistaEfectiva, libroActivo, sesionActiva } = useMemo(() => {
    if (vista.tipo === 'lista' || vista.tipo === 'crear-libro') {
      return {
        vistaEfectiva: vista,
        libroActivo: undefined,
        sesionActiva: undefined,
      };
    }

    const libroEncontrado = libros.find((l) => l.id === vista.libroId);
    if (!libroEncontrado) {
      return {
        vistaEfectiva: { tipo: 'lista' } as const,
        libroActivo: undefined,
        sesionActiva: undefined,
      };
    }

    if (vista.tipo === 'editar-sesion' || vista.tipo === 'eliminar-sesion') {
      const sesionesLibro = sesionesPorLibro.get(vista.libroId) ?? [];
      const sesionEncontrada = sesionesLibro.find(
        (s) => s.id === vista.sesionId,
      );
      if (!sesionEncontrada) {
        return {
          vistaEfectiva: {
            tipo: 'detalle',
            libroId: vista.libroId,
          } as const,
          libroActivo: libroEncontrado,
          sesionActiva: undefined,
        };
      }
      return {
        vistaEfectiva: vista,
        libroActivo: libroEncontrado,
        sesionActiva: sesionEncontrada,
      };
    }

    return {
      vistaEfectiva: vista,
      libroActivo: libroEncontrado,
      sesionActiva: undefined,
    };
  }, [vista, libros, sesionesPorLibro]);

  // Mover foco al botón de retorno cuando se entra en la vista de detalle.
  useEffect(() => {
    if (!abierto) {
      tipoVistaAnteriorRef.current = 'lista';
      return;
    }
    const tipoActual = vistaEfectiva.tipo;
    if (
      tipoActual === 'detalle' &&
      tipoVistaAnteriorRef.current !== 'detalle'
    ) {
      refVolverDetalle.current?.focus();
    }
    tipoVistaAnteriorRef.current = tipoActual;
  }, [abierto, vistaEfectiva.tipo]);

  const conteos = useMemo(() => {
    let leyendo = 0;
    let completado = 0;
    for (const libro of libros) {
      if (libro.estado === 'completado') {
        completado += 1;
      } else {
        leyendo += 1;
      }
    }
    return {
      leyendo,
      completado,
      todos: libros.length,
    };
  }, [libros]);

  const librosFiltrados = useMemo(() => {
    const consulta = busqueda.trim().toLowerCase();
    return libros.filter((libro) => {
      if (filtroEstado !== 'todos' && libro.estado !== filtroEstado) {
        return false;
      }
      if (!consulta) {
        return true;
      }
      return (
        libro.titulo.toLowerCase().includes(consulta) ||
        (libro.autor?.toLowerCase().includes(consulta) ?? false)
      );
    });
  }, [libros, filtroEstado, busqueda]);

  function manejarCerrar() {
    setVista({ tipo: 'lista' });
    setMinutosPrefillSesion(undefined);
    if (registroCronometradoPendiente) {
      onConsumirRegistroCronometrado?.();
    }
    onCerrar();
  }

  function salirDeRegistrarSesion(libroId: number) {
    setMinutosPrefillSesion(undefined);
    if (registroCronometradoPendiente) {
      onConsumirRegistroCronometrado?.();
    }
    setVista({ tipo: 'detalle', libroId });
  }

  function marcarPortadaFallida(url: string) {
    setPortadasFallidas((prev) =>
      prev[url] ? prev : { ...prev, [url]: true },
    );
  }

  const { tituloModal, descripcionModal } = (() => {
    switch (vistaEfectiva.tipo) {
      case 'lista':
        return {
          tituloModal: 'Libros',
          descripcionModal:
            'Explorá tu estantería, consultá tus sesiones y registrá nuevos avances.',
        };
      case 'detalle':
        return {
          tituloModal: 'Detalle del libro',
          descripcionModal: libroActivo?.titulo,
        };
      case 'crear-libro':
        return {
          tituloModal: 'Añadir libro',
          descripcionModal:
            'Cargá los datos de tu lectura manualmente. La portada es obligatoria para identificarla en tu estantería.',
        };
      case 'registrar-sesion':
        return {
          tituloModal: 'Registrar lectura',
          descripcionModal: libroActivo?.titulo,
        };
      case 'editar-libro':
        return {
          tituloModal: 'Editar libro',
          descripcionModal:
            'Podés ajustar todos los metadatos y la cantidad total de páginas cuando quieras.',
        };
      case 'completar-libro':
        return {
          tituloModal: 'Completar libro',
          descripcionModal: libroActivo?.titulo,
        };
      case 'eliminar-libro':
        return {
          tituloModal: 'Eliminar libro',
          descripcionModal: libroActivo?.titulo,
        };
      case 'editar-sesion':
        return {
          tituloModal: 'Editar sesión de lectura',
          descripcionModal: libroActivo?.titulo,
        };
      case 'eliminar-sesion':
        return {
          tituloModal: 'Eliminar sesión de lectura',
          descripcionModal: libroActivo?.titulo,
        };
    }
  })();

  const sesionesLibroActivo = useMemo(() => {
    if (!libroActivo || libroActivo.id === undefined) {
      return [];
    }
    return ordenarSesionesPorReciente(
      sesionesPorLibro.get(libroActivo.id) ?? [],
    );
  }, [libroActivo, sesionesPorLibro]);

  const minutosLibroActivo = useMemo(
    () => sesionesLibroActivo.reduce((acum, s) => acum + s.minutos, 0),
    [sesionesLibroActivo],
  );

  const estadoTemporizadorLibro = useMemo(() => {
    if (
      !libroActivo ||
      libroActivo.id === undefined ||
      !temporizadorActivo ||
      temporizadorActivo.libroId !== libroActivo.id
    ) {
      return null;
    }
    return calcularEstadoTemporizadorLectura(
      temporizadorActivo,
      ahoraMs ?? temporizadorActivo.iniciadaEn,
    );
  }, [libroActivo, temporizadorActivo, ahoraMs]);

  const libroOtroTemporizador = useMemo(() => {
    if (
      !temporizadorActivo ||
      !libroActivo ||
      temporizadorActivo.libroId === libroActivo.id
    ) {
      return null;
    }
    return libros.find((l) => l.id === temporizadorActivo.libroId) ?? null;
  }, [temporizadorActivo, libroActivo, libros]);

  return (
    <DialogoModal
      abierto={abierto}
      titulo={tituloModal}
      descripcion={descripcionModal}
      onCerrar={manejarCerrar}
      cerrarAlClickFuera={
        vistaEfectiva.tipo === 'lista' || vistaEfectiva.tipo === 'detalle'
      }
      className="w-[min(94vw,52rem)]"
    >
      {vistaEfectiva.tipo === 'lista' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs text-texto-secundario">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Privacidad local: tus libros y reflexiones se guardan solo en
                este dispositivo.
              </span>
            </p>
            <button
              type="button"
              onClick={() => setVista({ tipo: 'crear-libro' })}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-3.5 py-2 text-sm font-semibold text-acento-texto hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Añadir libro
            </button>
          </div>

          <search className="rounded-xl border border-borde bg-superficie-alt/50 p-3.5">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-texto-secundario">
                  Mostrar libros
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      {
                        valor: 'leyendo',
                        etiqueta: `En lectura (${conteos.leyendo})`,
                      },
                      {
                        valor: 'completado',
                        etiqueta: `Colección completada (${conteos.completado})`,
                      },
                      {
                        valor: 'todos',
                        etiqueta: `Todos (${conteos.todos})`,
                      },
                    ] as const
                  ).map((opcion) => {
                    const activo = filtroEstado === opcion.valor;
                    return (
                      <label
                        key={opcion.valor}
                        className={[
                          'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                          activo
                            ? 'border-acento bg-superficie text-acento'
                            : 'border-borde bg-superficie text-texto hover:border-acento/60',
                        ].join(' ')}
                      >
                        <input
                          type="radio"
                          name={`${idFiltroGrupo}-filtro`}
                          value={opcion.valor}
                          checked={activo}
                          onChange={() => setFiltroEstado(opcion.valor)}
                          className="h-4 w-4 accent-acento"
                        />
                        <span className="tabular-nums">{opcion.etiqueta}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="w-full space-y-1.5 md:max-w-xs">
                <label
                  htmlFor={idBusqueda}
                  className="block text-xs font-semibold text-texto-secundario"
                >
                  Buscar por título o autor
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-texto-secundario"
                    aria-hidden="true"
                  />
                  <input
                    id={idBusqueda}
                    type="search"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Filtrar biblioteca…"
                    className="min-h-11 w-full rounded-lg border border-borde bg-superficie py-2 pr-3 pl-9 text-base text-texto placeholder:text-texto-secundario/70"
                  />
                </div>
              </div>
            </div>
          </search>

          {librosFiltrados.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-borde bg-superficie-alt/40 px-4 py-10 text-center">
              <BookOpen
                className="h-9 w-9 text-texto-secundario"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-texto">
                  {libros.length === 0
                    ? 'Tu estantería está vacía'
                    : 'No hay libros que coincidan con este filtro'}
                </h3>
                <p className="text-sm text-texto-secundario">
                  {libros.length === 0
                    ? 'Añadí tu primer libro para registrar sesiones y restaurar la biblioteca.'
                    : 'Probá cambiando el filtro o limpiando la búsqueda.'}
                </p>
              </div>
              {libros.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setVista({ tipo: 'crear-libro' })}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Añadir libro
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroEstado('todos');
                    setBusqueda('');
                  }}
                  className="inline-flex min-h-11 items-center rounded-lg border border-borde bg-superficie px-4 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                >
                  Limpiar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {librosFiltrados.map((libro) => {
                const sesiones =
                  libro.id !== undefined
                    ? (sesionesPorLibro.get(libro.id) ?? [])
                    : [];
                const minutosLibro = sesiones.reduce(
                  (acum, s) => acum + s.minutos,
                  0,
                );
                const mostrarPortada =
                  Boolean(libro.portada) &&
                  !(libro.portada && portadasFallidas[libro.portada]);

                return (
                  <button
                    key={libro.id ?? libro.titulo}
                    type="button"
                    onClick={() => {
                      if (libro.id !== undefined) {
                        setVista({ tipo: 'detalle', libroId: libro.id });
                      }
                    }}
                    className="flex min-h-11 w-full gap-3 rounded-xl border border-borde bg-superficie p-3.5 text-left transition-colors hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                  >
                    <div className="flex aspect-[2/3] w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-alt sm:w-16">
                      {mostrarPortada ? (
                        <img
                          src={libro.portada}
                          alt={`Portada de ${libro.titulo}`}
                          className="h-full w-full object-cover"
                          onError={() => {
                            if (libro.portada) {
                              marcarPortadaFallida(libro.portada);
                            }
                          }}
                        />
                      ) : (
                        <BookOpen
                          className="h-6 w-6 text-texto-secundario"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="min-w-0 break-words text-sm font-semibold leading-snug text-texto sm:text-base">
                            {libro.titulo}
                          </h3>
                          {libro.autor ? (
                            <p className="min-w-0 break-words text-xs text-texto-secundario">
                              {libro.autor}
                            </p>
                          ) : null}
                        </div>
                        <Insignia
                          tono={
                            libro.estado === 'completado'
                              ? 'restauracion'
                              : 'acento'
                          }
                          className="shrink-0"
                        >
                          {libro.estado === 'completado'
                            ? 'Completado'
                            : 'En lectura'}
                        </Insignia>
                      </div>

                      {libro.paginasTotales !== undefined &&
                      libro.paginasTotales > 0 ? (
                        <BarraProgreso
                          valor={libro.paginaActual}
                          maximo={libro.paginasTotales}
                          etiqueta="Avance"
                          variante="restauracion"
                          detalle={`${libro.paginaActual} / ${libro.paginasTotales} págs.`}
                        />
                      ) : (
                        <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-texto-secundario tabular-nums">
                          {libro.capituloActual ? (
                            <span className="min-w-0 break-words">
                              Cap.: {libro.capituloActual}
                            </span>
                          ) : null}
                          {libro.paginaActual > 0 ? (
                            <span>Pág. {libro.paginaActual}</span>
                          ) : null}
                        </div>
                      )}

                      <p className="text-xs tabular-nums text-texto-secundario">
                        {minutosLibro} min · {sesiones.length}{' '}
                        {sesiones.length === 1 ? 'sesión' : 'sesiones'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : vistaEfectiva.tipo === 'detalle' && libroActivo ? (
        <div className="space-y-5">
          <div>
            <button
              ref={refVolverDetalle}
              type="button"
              onClick={() => setVista({ tipo: 'lista' })}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Volver a libros
            </button>
          </div>

          <div className="flex gap-4">
            <div className="flex aspect-[2/3] w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-alt sm:w-24">
              {Boolean(libroActivo.portada) &&
              !(libroActivo.portada && portadasFallidas[libroActivo.portada]) ? (
                <img
                  src={libroActivo.portada}
                  alt={`Portada de ${libroActivo.titulo}`}
                  className="h-full w-full object-cover"
                  onError={() => {
                    if (libroActivo.portada) {
                      marcarPortadaFallida(libroActivo.portada);
                    }
                  }}
                />
              ) : (
                <BookOpen
                  className="h-7 w-7 text-texto-secundario"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="min-w-0 break-words text-base font-semibold leading-snug text-texto sm:text-lg">
                    {libroActivo.titulo}
                  </h3>
                  {libroActivo.autor ? (
                    <p className="min-w-0 break-words text-sm text-texto-secundario">
                      {libroActivo.autor}
                    </p>
                  ) : null}
                </div>
                <Insignia
                  tono={
                    libroActivo.estado === 'completado'
                      ? 'restauracion'
                      : 'acento'
                  }
                >
                  {libroActivo.estado === 'completado'
                    ? 'Completado'
                    : 'En lectura'}
                </Insignia>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-texto-secundario">
                {libroActivo.capituloActual ? (
                  <span className="min-w-0 break-words">
                    Capítulo: {libroActivo.capituloActual}
                  </span>
                ) : null}
                {libroActivo.paginasTotales === undefined &&
                libroActivo.paginaActual > 0 ? (
                  <span>Página actual: {libroActivo.paginaActual}</span>
                ) : null}
                <span>
                  {minutosLibroActivo} min registrados (
                  {sesionesLibroActivo.length}{' '}
                  {sesionesLibroActivo.length === 1 ? 'sesión' : 'sesiones'})
                </span>
              </div>

              {libroActivo.paginasTotales !== undefined &&
              libroActivo.paginasTotales > 0 ? (
                <BarraProgreso
                  valor={libroActivo.paginaActual}
                  maximo={libroActivo.paginasTotales}
                  etiqueta="Avance de lectura"
                  variante="restauracion"
                  detalle={`${libroActivo.paginaActual} / ${libroActivo.paginasTotales} págs.`}
                />
              ) : null}

              {libroActivo.estado === 'completado' && libroActivo.notaFinal ? (
                <div className="min-w-0 break-words rounded-lg border border-borde bg-superficie-alt/70 px-3 py-2 text-sm text-texto">
                  <span className="font-medium text-texto-secundario">
                    Nota final:{' '}
                  </span>
                  {libroActivo.notaFinal}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-borde pt-3">
            <button
              type="button"
              onClick={() => {
                if (libroActivo.id !== undefined) {
                  setMinutosPrefillSesion(undefined);
                  setVista({
                    tipo: 'registrar-sesion',
                    libroId: libroActivo.id,
                  });
                }
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-3.5 py-2 text-sm font-semibold text-acento-texto hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Registrar lectura
            </button>

            {libroActivo.estado === 'leyendo' ? (
              <button
                type="button"
                onClick={() => {
                  if (libroActivo.id !== undefined) {
                    setVista({
                      tipo: 'completar-libro',
                      libroId: libroActivo.id,
                    });
                  }
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-restauracion/50 bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-restauracion focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
              >
                <CheckCircle2
                  className="h-4 w-4 text-restauracion"
                  aria-hidden="true"
                />
                Completar
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                if (libroActivo.id !== undefined) {
                  setVista({
                    tipo: 'editar-libro',
                    libroId: libroActivo.id,
                  });
                }
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Editar
            </button>

            <button
              type="button"
              onClick={() => {
                if (libroActivo.id !== undefined) {
                  setVista({
                    tipo: 'eliminar-libro',
                    libroId: libroActivo.id,
                  });
                }
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-red-700 hover:border-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento dark:text-red-400 dark:hover:border-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Eliminar
            </button>
          </div>

          {libroActivo.estado === 'leyendo' && estadoTemporizadorLibro ? (
            <section
              aria-label="Sesión de lectura cronometrada"
              className={[
                'space-y-3 rounded-xl border p-3.5',
                estadoTemporizadorLibro.objetivoAlcanzado
                  ? 'border-restauracion/70 bg-superficie-alt/80'
                  : 'border-acento/60 bg-superficie-alt/70',
              ].join(' ')}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-texto">
                  <Clock
                    className={[
                      'h-4 w-4 shrink-0',
                      estadoTemporizadorLibro.objetivoAlcanzado
                        ? 'text-restauracion'
                        : 'text-acento',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                  <span>Lectura en curso</span>
                </div>
                {estadoTemporizadorLibro.objetivoAlcanzado ? (
                  <span role="status">
                    <Insignia tono="restauracion">Objetivo cumplido</Insignia>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-2xl font-bold tabular-nums text-texto">
                  {formatearDuracion(
                    estadoTemporizadorLibro.transcurridoMs,
                    'transcurrido',
                  )}
                </p>
                {estadoTemporizadorLibro.restanteMs !== undefined ? (
                  <p className="text-xs font-medium tabular-nums text-texto-secundario">
                    {estadoTemporizadorLibro.objetivoAlcanzado
                      ? 'Tiempo objetivo alcanzado'
                      : `Restante: ${formatearDuracion(estadoTemporizadorLibro.restanteMs, 'restante')}`}
                  </p>
                ) : (
                  <p className="text-xs text-texto-secundario">
                    Modo libre (sugerido:{' '}
                    <span className="tabular-nums">
                      {estadoTemporizadorLibro.minutosSugeridos} min
                    </span>
                    )
                  </p>
                )}
              </div>

              {estadoTemporizadorLibro.porcentaje !== undefined ? (
                <BarraProgreso
                  valor={estadoTemporizadorLibro.porcentaje}
                  maximo={100}
                  etiqueta="Progreso del objetivo"
                  variante={
                    estadoTemporizadorLibro.objetivoAlcanzado
                      ? 'restauracion'
                      : 'xp'
                  }
                  detalle={`${Math.round(estadoTemporizadorLibro.porcentaje)}%`}
                />
              ) : null}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (libroActivo.id !== undefined) {
                      setMinutosPrefillSesion(
                        estadoTemporizadorLibro.minutosSugeridos,
                      );
                      setVista({
                        tipo: 'registrar-sesion',
                        libroId: libroActivo.id,
                      });
                    }
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-3.5 py-2 text-sm font-semibold text-acento-texto hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Terminar y registrar
                </button>
                {onDescartarTemporizador ? (
                  <button
                    type="button"
                    onClick={onDescartarTemporizador}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Descartar reloj
                  </button>
                ) : null}
              </div>
            </section>
          ) : libroActivo.estado === 'leyendo' && onIniciarTemporizador ? (
            <details className="group rounded-lg border border-borde bg-superficie-alt/40">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium text-texto">
                <span className="inline-flex items-center gap-1.5">
                  <Clock
                    className="h-4 w-4 shrink-0 text-acento"
                    aria-hidden="true"
                  />
                  Iniciar sesión de lectura con reloj
                </span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-texto-secundario transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="space-y-2.5 border-t border-borde p-3">
                {libroOtroTemporizador ? (
                  <p className="text-xs text-texto-secundario">
                    Ya tenés un reloj activo en «{libroOtroTemporizador.titulo}».
                    Si iniciás uno aquí, reemplazará la sesión anterior.
                  </p>
                ) : (
                  <p className="text-xs text-texto-secundario">
                    Opcional: cronometrá tu lectura y al terminar precargamos
                    los minutos reales. También podés registrar manualmente.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { etiqueta: 'Libre', minutos: undefined },
                      { etiqueta: '15 min', minutos: 15 },
                      { etiqueta: '25 min', minutos: 25 },
                      { etiqueta: '45 min', minutos: 45 },
                    ] as const
                  ).map((opcion) => (
                    <button
                      key={opcion.etiqueta}
                      type="button"
                      onClick={() => {
                        if (libroActivo.id !== undefined) {
                          onIniciarTemporizador(libroActivo.id, opcion.minutos);
                        }
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                    >
                      <Play className="h-3.5 w-3.5 text-acento" aria-hidden="true" />
                      <span className="tabular-nums">{opcion.etiqueta}</span>
                    </button>
                  ))}
                </div>
              </div>
            </details>
          ) : null}

          <details
            open
            className="group rounded-lg border border-borde bg-superficie-alt/40"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium text-texto">
              <span>
                Sesiones de lectura previas ({sesionesLibroActivo.length})
              </span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-texto-secundario transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="border-t border-borde p-3">
              {sesionesLibroActivo.length === 0 ? (
                <p className="text-sm text-texto-secundario">
                  Todavía no registraste sesiones para este libro.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {sesionesLibroActivo.map((sesion) => (
                    <li
                      key={sesion.id}
                      className="space-y-2 rounded-lg border border-borde bg-superficie p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 text-sm">
                          <p className="font-medium tabular-nums text-texto">
                            {formatearFechaLocalCorta(sesion.fecha)} ·{' '}
                            {sesion.minutos} min · {sesion.paginasLeidas}{' '}
                            {sesion.paginasLeidas === 1 ? 'página' : 'páginas'}
                          </p>
                          {sesion.capitulo ? (
                            <p className="min-w-0 break-words text-xs text-texto-secundario">
                              Capítulo: {sesion.capitulo}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                libroActivo.id !== undefined &&
                                sesion.id !== undefined
                              ) {
                                setVista({
                                  tipo: 'editar-sesion',
                                  libroId: libroActivo.id,
                                  sesionId: sesion.id,
                                });
                              }
                            }}
                            aria-label={`Editar sesión del ${formatearFechaDDMMAAAA(sesion.fecha) || sesion.fecha}`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-borde bg-superficie-alt px-3 py-1.5 text-xs font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                libroActivo.id !== undefined &&
                                sesion.id !== undefined
                              ) {
                                setVista({
                                  tipo: 'eliminar-sesion',
                                  libroId: libroActivo.id,
                                  sesionId: sesion.id,
                                });
                              }
                            }}
                            aria-label={`Eliminar sesión del ${formatearFechaDDMMAAAA(sesion.fecha) || sesion.fecha}`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-borde bg-superficie-alt px-3 py-1.5 text-xs font-medium text-red-700 hover:border-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento dark:text-red-400 dark:hover:border-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Eliminar
                          </button>
                        </div>
                      </div>
                      {sesion.reflexion ? (
                        <p className="flex min-w-0 items-start gap-1.5 rounded-md bg-superficie-alt/70 px-2.5 py-2 text-sm text-texto-secundario">
                          <Lock
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 break-words">
                            {sesion.reflexion}
                          </span>
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        </div>
      ) : vistaEfectiva.tipo === 'crear-libro' ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setVista({ tipo: 'lista' })}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver a libros
          </button>
          <FormularioLibroContenido
            key="crear-libro"
            libroEditar={null}
            onCancelar={() => setVista({ tipo: 'lista' })}
            onGuardar={async (datos) => {
              await onCrearLibro(datos);
              setFiltroEstado('leyendo');
              setVista({ tipo: 'lista' });
            }}
          />
        </div>
      ) : vistaEfectiva.tipo === 'registrar-sesion' && libroActivo ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => salirDeRegistrarSesion(vistaEfectiva.libroId)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al libro
          </button>
          <FormularioSesionLecturaContenido
            key={`registrar-${vistaEfectiva.libroId}-${minutosPrefillSesion ?? 'manual'}`}
            capituloSugerido={libroActivo.capituloActual}
            minutosIniciales={minutosPrefillSesion}
            onCancelar={() => salirDeRegistrarSesion(vistaEfectiva.libroId)}
            onGuardar={async (datos) => {
              await onRegistrarSesion(libroActivo, datos);
              salirDeRegistrarSesion(vistaEfectiva.libroId);
            }}
          />
        </div>
      ) : vistaEfectiva.tipo === 'editar-libro' && libroActivo ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al libro
          </button>
          <FormularioLibroContenido
            key={`editar-${vistaEfectiva.libroId}`}
            libroEditar={libroActivo}
            onCancelar={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            onGuardar={async (datos) => {
              await onEditarLibro(libroActivo, datos);
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId });
            }}
          />
        </div>
      ) : vistaEfectiva.tipo === 'completar-libro' && libroActivo ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al libro
          </button>
          <FormularioCompletarLibroContenido
            key={`completar-${vistaEfectiva.libroId}`}
            libro={libroActivo}
            onCancelar={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            onConfirmar={async (notaFinal) => {
              await onCompletarLibro(libroActivo, notaFinal);
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId });
            }}
          />
        </div>
      ) : vistaEfectiva.tipo === 'eliminar-libro' && libroActivo ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al libro
          </button>
          <ConfirmarEliminacionContenido
            key={`eliminar-libro-${vistaEfectiva.libroId}`}
            mensaje={`¿Querés eliminar «${libroActivo.titulo}» y todas sus sesiones de lectura? Esta acción no se puede deshacer.`}
            etiquetaConfirmar="Eliminar libro"
            onCancelar={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            onConfirmar={async () => {
              await onEliminarLibro(libroActivo);
              setVista({ tipo: 'lista' });
            }}
          />
        </div>
      ) : vistaEfectiva.tipo === 'editar-sesion' &&
        libroActivo &&
        sesionActiva ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al libro
          </button>
          <FormularioSesionLecturaContenido
            key={`editar-sesion-${vistaEfectiva.sesionId}`}
            sesionEditar={sesionActiva}
            onCancelar={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            onGuardar={async (datos) => {
              await onEditarSesion(libroActivo, sesionActiva, datos);
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId });
            }}
          />
        </div>
      ) : vistaEfectiva.tipo === 'eliminar-sesion' &&
        libroActivo &&
        sesionActiva ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al libro
          </button>
          <ConfirmarEliminacionContenido
            key={`eliminar-sesion-${vistaEfectiva.sesionId}`}
            mensaje={`¿Querés eliminar la sesión del ${formatearFechaDDMMAAAA(sesionActiva.fecha) || sesionActiva.fecha} (${sesionActiva.minutos} min) de «${libroActivo.titulo}»?`}
            etiquetaConfirmar="Eliminar sesión"
            onCancelar={() =>
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId })
            }
            onConfirmar={async () => {
              await onEliminarSesion(libroActivo, sesionActiva);
              setVista({ tipo: 'detalle', libroId: vistaEfectiva.libroId });
            }}
          />
        </div>
      ) : null}
    </DialogoModal>
  );
}
