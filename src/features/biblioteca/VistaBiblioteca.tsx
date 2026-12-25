import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookCheck,
  BookOpen,
  Clock,
  Heart,
  ImageOff,
  Info,
  Lock,
  MessageSquare,
  Plus,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import balance from '../../content/balance.json';
import dialogosContenido from '../../content/dialogos.json';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import {
  completarLibro,
  crearLibro,
  editarLibro,
  editarSesionLectura,
  eliminarLibro,
  eliminarSesionLectura,
  registrarSesionLectura,
} from '../../db/operaciones';
import { calcularEstadoBiblioteca } from '../../domain/biblioteca';
import {
  obtenerDialogoEvento,
  obtenerSpritePersonaje,
} from '../../domain/dialogos';
import { interpolarNombreJugador } from '../../domain/interpolacionTexto';
import { obtenerProgresoVinculo } from '../../domain/progresion';
import type { Libro, RegistroLectura } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import {
  type NuevoAviso,
  useAvisos,
} from '../../ui/componentes/sistemaAvisos';
import { CajaDialogo } from '../../ui/contenedores/CajaDialogo';
import { resolverRutaFondo } from '../../ui/contenedores/resolucionAssets';
import {
  formatearDuracion,
  useRelojReal,
} from '../expediciones/relojExpedicion';
import {
  type DatosFormularioLibro,
  type DatosFormularioSesion,
  DialogoFormularioLibro,
} from './DialogosBiblioteca';
import { ModalCatalogoLibros } from './ModalCatalogoLibros';
import { HOTSPOTS_BIBLIOTECA, obtenerInfoEstadoBiblioteca } from './portadas';
import {
  type SesionLecturaCronometrada,
  calcularEstadoTemporizadorLectura,
  guardarTemporizadorLectura,
  leerTemporizadorLectura,
  limpiarTemporizadorLectura,
} from './temporizadorLectura';

const CLASE_HOTSPOT =
  'absolute z-10 inline-flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-xl border border-borde/80 bg-superficie/80 px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap text-texto shadow-sm backdrop-blur-sm transition-colors duration-150 hover:border-acento hover:bg-superficie hover:shadow-md focus-visible:border-acento focus-visible:bg-superficie';

const CLASE_TARJETA_HUD =
  'pointer-events-auto flex items-center gap-2 rounded-xl border border-borde/80 bg-superficie/85 px-2.5 py-1.5 backdrop-blur-md sm:px-3 sm:py-2';

const CLASE_BOTON_FLOTANTE =
  'pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-borde bg-superficie/85 text-texto shadow-md backdrop-blur-md transition-colors hover:border-acento hover:bg-superficie focus-visible:border-acento focus-visible:bg-superficie sm:h-12 sm:w-12';

/** Vista inmersiva a pantalla completa de la Biblioteca con HUD flotante y hotspots interactivos. */
export function VistaBiblioteca() {
  const datos = useLiveQuery(async () => {
    const [edificio, libros, registros, bibliotecaria, estadoJugador] =
      await Promise.all([
        db.edificios.get('biblioteca'),
        db.libros.toArray(),
        db.registrosLectura.toArray(),
        db.personajes.get('bibliotecaria'),
        db.estadoJugador.get('principal'),
      ]);
    return { edificio, libros, registros, bibliotecaria, estadoJugador };
  });

  const { mostrarAviso } = useAvisos();
  const reducirMovimiento = useReducedMotion();
  const refScroller = useRef<HTMLDivElement>(null);

  const [rutaFondoFallida, setRutaFondoFallida] = useState<string | null>(null);
  const [modalCrearLibroAbierto, setModalCrearLibroAbierto] = useState(false);
  const [catalogoAbierto, setCatalogoAbierto] = useState(false);
  const [detallesAbiertos, setDetallesAbiertos] = useState(false);
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [temporizadorActivo, setTemporizadorActivo] =
    useState<SesionLecturaCronometrada | null>(() => leerTemporizadorLectura());
  const [registroCronometradoPendiente, setRegistroCronometradoPendiente] =
    useState<{ libroId: number; minutos: number } | null>(null);
  const [ultimoEventoDialogo, setUltimoEventoDialogo] = useState<{
    evento: 'lecturaRegistrada' | 'libroCompletado' | 'bibliotecaRestaurada';
    semilla: number;
  } | null>(null);

  const cargando = datos === undefined;

  const libroTemporizador = useMemo(() => {
    if (!temporizadorActivo || cargando) {
      return null;
    }
    return (
      datos.libros.find((libro) => libro.id === temporizadorActivo.libroId) ??
      null
    );
  }, [temporizadorActivo, cargando, datos]);

  const temporizadorEfectivo =
    !cargando && temporizadorActivo && !libroTemporizador
      ? null
      : temporizadorActivo;

  const ahoraMs = useRelojReal(Boolean(temporizadorEfectivo));

  useEffect(() => {
    if (!cargando && temporizadorActivo && !libroTemporizador) {
      limpiarTemporizadorLectura();
    }
  }, [cargando, temporizadorActivo, libroTemporizador]);

  const estadoTemporizadorEfectivo = useMemo(() => {
    if (!temporizadorEfectivo || !libroTemporizador) {
      return null;
    }
    return calcularEstadoTemporizadorLectura(temporizadorEfectivo, ahoraMs);
  }, [temporizadorEfectivo, libroTemporizador, ahoraMs]);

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

  const resumen = useMemo(() => {
    const registros = datos?.registros ?? [];
    const libros = datos?.libros ?? [];
    const minutosTotales = registros.reduce(
      (acum, registro) => acum + Math.max(0, registro.minutos),
      0,
    );
    const librosCompletados = libros.filter(
      (libro) => libro.estado === 'completado',
    ).length;
    const estadoCalculado = calcularEstadoBiblioteca(
      minutosTotales,
      librosCompletados,
    );
    const sesionesPorLibro = new Map<number, RegistroLectura[]>();
    for (const registro of registros) {
      const lista = sesionesPorLibro.get(registro.libroId) ?? [];
      lista.push(registro);
      sesionesPorLibro.set(registro.libroId, lista);
    }

    return {
      minutosTotales,
      librosCompletados,
      estadoCalculado,
      sesionesPorLibro,
    };
  }, [datos]);

  const librosOrdenados = useMemo(
    () =>
      (datos?.libros ?? []).toSorted((a, b) => b.iniciadoEn - a.iniciadoEn),
    [datos?.libros],
  );

  const progresoVinculo = obtenerProgresoVinculo(
    datos?.bibliotecaria?.puntosVinculo ?? 0,
  );
  const infoEstado = obtenerInfoEstadoBiblioteca(
    resumen.estadoCalculado.estadoVisual,
  );
  const infoSiguiente = resumen.estadoCalculado.siguienteEstado
    ? obtenerInfoEstadoBiblioteca(resumen.estadoCalculado.siguienteEstado)
    : null;

  const rutaFondo = resolverRutaFondo(infoEstado.fondo);
  const mostrarFondo = Boolean(rutaFondo) && rutaFondoFallida !== rutaFondo;

  const saludoBibliotecaria = dialogosContenido.bienvenida.find(
    (item) => item.personajeId === 'bibliotecaria',
  );
  const nombreBibliotecaria =
    personajesContenido.find((pj) => pj.id === 'bibliotecaria')?.nombre ??
    'Bibliotecaria';
  const nombreJugador = datos?.estadoJugador?.nombreJugador;
  const textoSaludoBibliotecaria = interpolarNombreJugador(
    saludoBibliotecaria?.texto ??
      'La biblioteca guarda cada lectura como una semilla para reconstruir este lugar.',
    nombreJugador,
  );
  const dialogoContextual = useMemo(
    () =>
      ultimoEventoDialogo
        ? obtenerDialogoEvento(ultimoEventoDialogo.evento, {
            personajeId: 'bibliotecaria',
            nombreJugador,
            semilla: ultimoEventoDialogo.semilla,
          })
        : null,
    [ultimoEventoDialogo, nombreJugador],
  );

  function manejarIniciarTemporizador(libroId: number, duracionMin?: number) {
    const nuevaSesion: SesionLecturaCronometrada = {
      libroId,
      iniciadaEn: Date.now(),
      ...(duracionMin !== undefined
        ? { duracionObjetivoMs: duracionMin * 60_000 }
        : {}),
    };
    guardarTemporizadorLectura(nuevaSesion);
    setTemporizadorActivo(nuevaSesion);
    setRegistroCronometradoPendiente(null);
  }

  function manejarDescartarTemporizador() {
    limpiarTemporizadorLectura();
    setTemporizadorActivo(null);
    setRegistroCronometradoPendiente(null);
  }

  function manejarTerminarYRegistrarDesdeHud() {
    if (
      !temporizadorEfectivo ||
      !estadoTemporizadorEfectivo ||
      !libroTemporizador
    ) {
      return;
    }
    setRegistroCronometradoPendiente({
      libroId: temporizadorEfectivo.libroId,
      minutos: estadoTemporizadorEfectivo.minutosSugeridos,
    });
    setCatalogoAbierto(true);
  }

  function emitirAvisoDespuesDeCerrar(
    cerrarModal: () => void,
    aviso: NuevoAviso,
  ) {
    cerrarModal();
    window.setTimeout(() => {
      mostrarAviso(aviso);
    }, 0);
  }

  async function manejarCrearLibroDesdeHotspot(valores: DatosFormularioLibro) {
    await crearLibro({
      titulo: valores.titulo,
      autor: valores.autor,
      paginasTotales: valores.paginasTotales,
      capituloActual: valores.capituloActual,
      portada: valores.portada,
    });
    emitirAvisoDespuesDeCerrar(() => setModalCrearLibroAbierto(false), {
      titulo: 'Libro agregado',
      detalle: `«${valores.titulo}» ya está en tu biblioteca.`,
      tono: 'exito',
    });
  }

  async function manejarCrearLibroCatalogo(valores: DatosFormularioLibro) {
    await crearLibro({
      titulo: valores.titulo,
      autor: valores.autor,
      paginasTotales: valores.paginasTotales,
      capituloActual: valores.capituloActual,
      portada: valores.portada,
    });
    mostrarAviso({
      titulo: 'Libro agregado',
      detalle: `«${valores.titulo}» ya está en tu biblioteca.`,
      tono: 'exito',
    });
  }

  async function manejarEditarLibroCatalogo(
    libro: Libro,
    valores: DatosFormularioLibro,
  ) {
    if (libro.id === undefined) {
      return;
    }
    await editarLibro(libro.id, valores);
    mostrarAviso({
      titulo: 'Libro actualizado',
      detalle: `Se guardaron los cambios de «${valores.titulo}».`,
      tono: 'exito',
    });
  }

  async function manejarRegistrarSesionCatalogo(
    libro: Libro,
    valores: DatosFormularioSesion,
  ) {
    if (libro.id === undefined) {
      return;
    }
    const resultado = await registrarSesionLectura({
      libroId: libro.id,
      fecha: valores.fecha,
      minutos: valores.minutos,
      paginasLeidas: valores.paginasLeidas,
      capitulo: valores.capitulo,
      reflexion: valores.reflexion,
    });
    const etiquetaNuevoEstado = obtenerInfoEstadoBiblioteca(
      resultado.estadoBiblioteca,
    ).etiqueta;
    if (temporizadorActivo?.libroId === libro.id) {
      limpiarTemporizadorLectura();
      setTemporizadorActivo(null);
      setRegistroCronometradoPendiente(null);
    }
    setUltimoEventoDialogo((prev) => ({
      evento: resultado.cambioEstado
        ? 'bibliotecaRestaurada'
        : 'lecturaRegistrada',
      semilla: (prev?.semilla ?? 0) + 1,
    }));
    const detalleBase = `«${libro.titulo}» · +${resultado.puntosVinculoGanados} pts de vínculo con ${nombreBibliotecaria}.`;
    mostrarAviso(
      resultado.cambioEstado
        ? {
            titulo: `¡La Biblioteca avanzó a «${etiquetaNuevoEstado}»!`,
            detalle: detalleBase,
            tono: 'restauracion',
          }
        : {
            titulo: 'Sesión de lectura registrada',
            detalle: detalleBase,
            tono: 'vinculo',
          },
    );
  }

  async function manejarEditarSesionCatalogo(
    libro: Libro,
    sesion: RegistroLectura,
    valores: DatosFormularioSesion,
  ) {
    if (sesion.id === undefined) {
      return;
    }
    await editarSesionLectura(sesion.id, {
      fecha: valores.fecha,
      minutos: valores.minutos,
      paginasLeidas: valores.paginasLeidas,
      capitulo: valores.capitulo,
      reflexion: valores.reflexion,
    });
    mostrarAviso({
      titulo: 'Sesión actualizada',
      detalle: `Se editó el registro de «${libro.titulo}».`,
      tono: 'exito',
    });
  }

  async function manejarCompletarLibroCatalogo(
    libro: Libro,
    notaFinal?: string,
  ) {
    if (libro.id === undefined) {
      return;
    }
    const resultado = await completarLibro(libro.id, notaFinal);
    if (resultado.yaCompletado) {
      mostrarAviso({
        titulo: 'Libro ya completado',
        detalle: `«${libro.titulo}» ya figuraba en tu colección completada.`,
        tono: 'info',
      });
      return;
    }
    const etiquetaNuevoEstado = obtenerInfoEstadoBiblioteca(
      resultado.estadoBiblioteca,
    ).etiqueta;
    setUltimoEventoDialogo((prev) => ({
      evento: resultado.cambioEstado
        ? 'bibliotecaRestaurada'
        : 'libroCompletado',
      semilla: (prev?.semilla ?? 0) + 1,
    }));
    const minutosBonoLibro =
      balance.biblioteca.bonificacionLibroCompletado.minutosEquivalentes;
    const detalleBase = `«${libro.titulo}» · +${minutosBonoLibro} min equivalentes y +${resultado.bonificacionVinculo} pts de vínculo con ${nombreBibliotecaria}.`;
    mostrarAviso(
      resultado.cambioEstado
        ? {
            titulo: `¡Libro completado y Biblioteca «${etiquetaNuevoEstado}»!`,
            detalle: detalleBase,
            tono: 'restauracion',
          }
        : {
            titulo: '¡Libro completado!',
            detalle: detalleBase,
            tono: 'restauracion',
          },
    );
  }

  async function manejarEliminarLibroCatalogo(libro: Libro) {
    if (libro.id === undefined) {
      return;
    }
    await eliminarLibro(libro.id);
    if (temporizadorActivo?.libroId === libro.id) {
      manejarDescartarTemporizador();
    }
    mostrarAviso({
      titulo: 'Libro eliminado',
      detalle: `Se eliminó «${libro.titulo}» junto con sus sesiones asociadas.`,
      tono: 'info',
    });
  }

  async function manejarEliminarSesionCatalogo(
    libro: Libro,
    sesion: RegistroLectura,
  ) {
    if (sesion.id === undefined) {
      return;
    }
    await eliminarSesionLectura(sesion.id);
    mostrarAviso({
      titulo: 'Sesión eliminada',
      detalle: `Se eliminó la sesión de lectura de «${libro.titulo}».`,
      tono: 'info',
    });
  }

  return (
    <section
      aria-label="Biblioteca"
      className="relative h-full w-full overflow-hidden select-none"
    >
      <h1 className="sr-only">Biblioteca</h1>

      {cargando ? (
        <div className="flex h-full w-full items-center justify-center bg-superficie-alt p-4">
          <p className="text-sm font-medium text-texto-secundario" role="status">
            Cargando biblioteca…
          </p>
        </div>
      ) : (
        <>
          <div
            ref={refScroller}
            className="escena-panoramica-scroller h-full w-full overflow-x-auto overflow-y-hidden"
          >
            <div className="escena-panoramica-lienzo">
              {mostrarFondo && rutaFondo ? (
                <AnimatePresence initial={false}>
                  <motion.img
                    key={rutaFondo}
                    src={rutaFondo}
                    alt={`Vista panorámica de la biblioteca (${infoEstado.etiqueta})`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: reducirMovimiento ? 0 : 0.45,
                      ease: 'easeOut',
                    }}
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={() => setRutaFondoFallida(rutaFondo)}
                  />
                </AnimatePresence>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-superficie-alt p-6 text-center">
                  <ImageOff
                    className="h-8 w-8 text-texto-secundario"
                    aria-hidden="true"
                  />
                  <p className="text-base font-semibold text-texto">
                    Biblioteca
                  </p>
                  <p className="text-sm text-texto-secundario">
                    No se pudo cargar la ilustración panorámica de la
                    biblioteca.
                  </p>
                </div>
              )}

              <button
                type="button"
                style={HOTSPOTS_BIBLIOTECA.anadirLibro}
                onClick={() => setModalCrearLibroAbierto(true)}
                className={CLASE_HOTSPOT}
              >
                <Plus
                  className="h-4 w-4 shrink-0 text-acento"
                  aria-hidden="true"
                />
                <span>Añadir libro</span>
              </button>

              <button
                type="button"
                style={HOTSPOTS_BIBLIOTECA.libros}
                onClick={() => setCatalogoAbierto(true)}
                className={CLASE_HOTSPOT}
              >
                <BookOpen
                  className="h-4 w-4 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <span>Libros</span>
                <span className="rounded bg-superficie-alt px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-texto-secundario">
                  {datos.libros.length}
                </span>
              </button>
            </div>
          </div>

          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-2 pt-2 sm:px-4 sm:pt-3">
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setDetallesAbiertos(true)}
                aria-label={`Estado de la biblioteca: ${infoEstado.etiqueta} (${infoEstado.etapa}), ${resumen.estadoCalculado.porcentajeProgreso}% de restauración. Ver detalles`}
                className={`${CLASE_TARJETA_HUD} text-left transition-colors hover:border-acento hover:bg-superficie focus-visible:border-acento focus-visible:bg-superficie`}
              >
                <BookOpen
                  className="h-4 w-4 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    {infoEstado.etiqueta} ({infoEstado.etapa})
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {resumen.estadoCalculado.porcentajeProgreso}%
                  </p>
                </div>
                <Info
                  className="h-3.5 w-3.5 shrink-0 text-texto-secundario"
                  aria-hidden="true"
                />
              </button>

              <div className={CLASE_TARJETA_HUD}>
                <Clock
                  className="h-4 w-4 shrink-0 text-acento"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Minutos efectivos
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {resumen.estadoCalculado.minutosEfectivos}
                  </p>
                </div>
              </div>

              <div className={CLASE_TARJETA_HUD}>
                <BookCheck
                  className="h-4 w-4 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Libros completados
                  </p>
                  <p className="text-sm font-bold tabular-nums text-texto sm:text-base">
                    {resumen.librosCompletados}
                  </p>
                </div>
              </div>

              <div className={CLASE_TARJETA_HUD}>
                <Heart
                  className="h-4 w-4 shrink-0 text-vinculo"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    Vínculo {nombreBibliotecaria}
                  </p>
                  <p className="truncate text-sm font-bold tabular-nums text-texto sm:text-base">
                    Nv. {progresoVinculo.nivelVinculo}{' '}
                    <span className="text-xs font-medium text-texto-secundario">
                      ({progresoVinculo.puntosEnNivelActual}/
                      {progresoVinculo.puntosPorNivel} pts)
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {temporizadorEfectivo &&
            libroTemporizador &&
            estadoTemporizadorEfectivo ? (
              <div className="mt-2 flex justify-center">
                <div
                  className={[
                    'pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border bg-superficie/92 px-3.5 py-1.5 text-xs font-semibold text-texto shadow-md backdrop-blur-md sm:text-sm',
                    estadoTemporizadorEfectivo.objetivoAlcanzado
                      ? 'border-restauracion'
                      : 'border-acento',
                  ].join(' ')}
                >
                  <Clock
                    className={[
                      'h-4 w-4 shrink-0',
                      estadoTemporizadorEfectivo.objetivoAlcanzado
                        ? 'text-restauracion'
                        : 'text-acento',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                  <span className="max-w-[16rem] truncate sm:max-w-[22rem]">
                    Leyendo: {libroTemporizador.titulo} ·{' '}
                    <span
                      className={[
                        'tabular-nums',
                        estadoTemporizadorEfectivo.objetivoAlcanzado
                          ? 'text-restauracion'
                          : 'text-acento',
                      ].join(' ')}
                    >
                      {estadoTemporizadorEfectivo.restanteMs !== undefined
                        ? estadoTemporizadorEfectivo.objetivoAlcanzado
                          ? `Objetivo cumplido (${formatearDuracion(estadoTemporizadorEfectivo.transcurridoMs, 'transcurrido')})`
                          : `${formatearDuracion(estadoTemporizadorEfectivo.restanteMs, 'restante')} rest.`
                        : formatearDuracion(
                            estadoTemporizadorEfectivo.transcurridoMs,
                            'transcurrido',
                          )}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={manejarTerminarYRegistrarDesdeHud}
                    className="inline-flex min-h-11 items-center rounded-full bg-acento px-3 py-1.5 text-xs font-semibold text-acento-texto hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
                  >
                    Terminar y registrar
                  </button>
                </div>
              </div>
            ) : null}
          </header>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-end gap-2 px-2 pb-2 sm:px-4 sm:pb-3">
            <button
              type="button"
              aria-label="Ver detalles de restauración y vínculo"
              onClick={() => setDetallesAbiertos(true)}
              className={CLASE_BOTON_FLOTANTE}
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label={`Abrir diálogo con ${nombreBibliotecaria}`}
              onClick={() => setDialogoAbierto(true)}
              className={CLASE_BOTON_FLOTANTE}
            >
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}

      {modalCrearLibroAbierto ? (
        <DialogoFormularioLibro
          key="crear-libro-hotspot"
          abierto={modalCrearLibroAbierto}
          libroEditar={null}
          onCerrar={() => setModalCrearLibroAbierto(false)}
          onGuardar={manejarCrearLibroDesdeHotspot}
        />
      ) : null}

      <ModalCatalogoLibros
        abierto={catalogoAbierto}
        libros={librosOrdenados}
        sesionesPorLibro={resumen.sesionesPorLibro}
        temporizadorActivo={temporizadorEfectivo}
        ahoraMs={ahoraMs}
        onIniciarTemporizador={manejarIniciarTemporizador}
        onDescartarTemporizador={manejarDescartarTemporizador}
        registroCronometradoPendiente={registroCronometradoPendiente}
        onConsumirRegistroCronometrado={() =>
          setRegistroCronometradoPendiente(null)
        }
        onCerrar={() => setCatalogoAbierto(false)}
        onCrearLibro={manejarCrearLibroCatalogo}
        onEditarLibro={manejarEditarLibroCatalogo}
        onRegistrarSesion={manejarRegistrarSesionCatalogo}
        onEditarSesion={manejarEditarSesionCatalogo}
        onCompletarLibro={manejarCompletarLibroCatalogo}
        onEliminarLibro={manejarEliminarLibroCatalogo}
        onEliminarSesion={manejarEliminarSesionCatalogo}
      />

      <DialogoModal
        abierto={detallesAbiertos}
        titulo="Restauración y vínculo"
        descripcion={`Estado actual: ${infoEstado.etiqueta} (${infoEstado.etapa})`}
        onCerrar={() => setDetallesAbiertos(false)}
        cerrarAlClickFuera
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-texto-secundario">
              Etapa de restauración
            </span>
            <Insignia tono="restauracion">
              {infoEstado.etiqueta} ({infoEstado.etapa})
            </Insignia>
          </div>

          <BarraProgreso
            valor={resumen.estadoCalculado.porcentajeProgreso}
            maximo={100}
            etiqueta={
              infoSiguiente
                ? `Progreso hacia «${infoSiguiente.etiqueta}»`
                : 'Biblioteca completamente recuperada'
            }
            variante="restauracion"
            detalle={`${resumen.estadoCalculado.porcentajeProgreso}%`}
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Minutos efectivos"
              valor={resumen.estadoCalculado.minutosEfectivos}
              subtexto={`${resumen.minutosTotales} leídos + bono`}
            />
            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Libros completados"
              valor={resumen.librosCompletados}
              subtexto={`+${balance.biblioteca.bonificacionLibroCompletado.minutosEquivalentes} min eq. c/u`}
            />
          </div>

          {infoSiguiente ? (
            <p className="text-xs text-texto-secundario">
              Próximo hito: alcanzar{' '}
              <strong className="tabular-nums text-texto">
                {resumen.estadoCalculado.minutosObjetivoSiguiente} min efectivos
              </strong>{' '}
              o{' '}
              <strong className="tabular-nums text-texto">
                {resumen.estadoCalculado.librosObjetivoSiguiente}{' '}
                {resumen.estadoCalculado.librosObjetivoSiguiente === 1
                  ? 'libro completado'
                  : 'libros completados'}
              </strong>
              .
            </p>
          ) : (
            <p className="text-xs text-texto-secundario">
              ¡La biblioteca está en su esplendor! Cada nueva lectura sigue
              sumando vínculo y recuerdos.
            </p>
          )}

          <div className="space-y-2 border-t border-borde pt-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-texto">
                {nombreBibliotecaria}
              </span>
              <span className="tabular-nums text-texto-secundario">
                Vínculo nivel {progresoVinculo.nivelVinculo}
              </span>
            </div>
            <BarraProgreso
              valor={progresoVinculo.puntosEnNivelActual}
              maximo={progresoVinculo.puntosPorNivel}
              etiqueta={`Vínculo con ${nombreBibliotecaria}`}
              variante="vinculo"
              detalle={`${progresoVinculo.puntosEnNivelActual} / ${progresoVinculo.puntosPorNivel} pts`}
            />
          </div>

          <p className="flex items-center gap-1.5 border-t border-borde pt-3 text-xs text-texto-secundario">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Privacidad local: tus libros, sesiones y reflexiones se almacenan
              solo en este dispositivo.
            </span>
          </p>
        </div>
      </DialogoModal>

      <DialogoModal
        abierto={dialogoAbierto}
        titulo={`Mensaje de ${nombreBibliotecaria}`}
        onCerrar={() => setDialogoAbierto(false)}
        cerrarAlClickFuera
      >
        <CajaDialogo
          hablante={nombreBibliotecaria}
          sprite={
            dialogoContextual?.sprite ?? obtenerSpritePersonaje('bibliotecaria')
          }
          expresion={dialogoContextual?.expresion ?? 'neutral'}
          texto={dialogoContextual?.texto ?? textoSaludoBibliotecaria}
          nombreJugador={nombreJugador}
          abiertoPorDefecto={true}
          tituloResumen={`Mensaje de ${nombreBibliotecaria}`}
        />
      </DialogoModal>
    </section>
  );
}
