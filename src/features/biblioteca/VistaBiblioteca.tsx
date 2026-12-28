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
  registrarVisitaBibliotecaDiaria,
} from '../../db/operaciones';
import { calcularEstadoBiblioteca } from '../../domain/biblioteca';
import {
  obtenerDialogoEvento,
  obtenerSpritePersonaje,
} from '../../domain/dialogos';
import { obtenerFechaLocalISO } from '../../domain/fechas';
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
import { useRelojReal } from '../expediciones/relojExpedicion';
import {
  type DatosFormularioLibro,
  type DatosFormularioSesion,
  DialogoFormularioLibro,
} from './DialogosBiblioteca';
import { ModalCatalogoLibros } from './ModalCatalogoLibros';
import {
  type DatosCierreMesaLectura,
  ModalMesaLectura,
} from './ModalMesaLectura';
import { HOTSPOTS_BIBLIOTECA, obtenerInfoEstadoBiblioteca } from './portadas';
import {
  type SesionLecturaCronometrada,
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

const SALUDOS_DIARIOS_BIBLIOTECA =
  dialogosContenido.saludoBibliotecaDiario ?? [];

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
  const [volverAMesaTrasCrear, setVolverAMesaTrasCrear] = useState(false);
  const [catalogoAbierto, setCatalogoAbierto] = useState(false);
  const [mesaLecturaAbierta, setMesaLecturaAbierta] = useState(false);
  const [detallesAbiertos, setDetallesAbiertos] = useState(false);
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [saludoDiarioCerradoEnSesion, setSaludoDiarioCerradoEnSesion] =
    useState(false);
  const [temporizadorActivo, setTemporizadorActivo] =
    useState<SesionLecturaCronometrada | null>(() => leerTemporizadorLectura());
  const [ultimoEventoDialogo, setUltimoEventoDialogo] = useState<{
    evento: 'lecturaRegistrada' | 'libroCompletado' | 'bibliotecaRestaurada';
    semilla: number;
  } | null>(null);

  const hoyISO = obtenerFechaLocalISO();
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
    const paginasTotalesLeidas = registros.reduce(
      (acum, registro) => acum + Math.max(0, registro.paginasLeidas),
      0,
    );
    const librosCompletados = libros.filter(
      (libro) => libro.estado === 'completado',
    ).length;
    const estadoCalculado = calcularEstadoBiblioteca(
      minutosTotales,
      librosCompletados,
      balance.biblioteca,
      paginasTotalesLeidas,
    );
    const sesionesPorLibro = new Map<number, RegistroLectura[]>();
    for (const registro of registros) {
      const lista = sesionesPorLibro.get(registro.libroId) ?? [];
      lista.push(registro);
      sesionesPorLibro.set(registro.libroId, lista);
    }

    return {
      minutosTotales,
      paginasTotalesLeidas,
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
  const entradaSaludoDiario = useMemo(() => {
    if (SALUDOS_DIARIOS_BIBLIOTECA.length === 0) {
      return null;
    }
    const numeroFecha = Number(hoyISO.replaceAll('-', ''));
    const indice = Number.isFinite(numeroFecha)
      ? numeroFecha % SALUDOS_DIARIOS_BIBLIOTECA.length
      : 0;
    return SALUDOS_DIARIOS_BIBLIOTECA[indice] ?? null;
  }, [hoyISO]);
  const textoSaludoDiario = interpolarNombreJugador(
    entradaSaludoDiario?.texto ?? textoSaludoBibliotecaria,
    nombreJugador,
  );
  const saludoDiarioAbierto =
    !cargando &&
    !temporizadorEfectivo &&
    datos.estadoJugador?.ultimaVisitaBibliotecaFecha !== hoyISO &&
    !saludoDiarioCerradoEnSesion &&
    !catalogoAbierto &&
    !mesaLecturaAbierta &&
    !modalCrearLibroAbierto &&
    !detallesAbiertos &&
    !dialogoAbierto;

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

  async function manejarCerrarSaludoDiario() {
    setSaludoDiarioCerradoEnSesion(true);
    try {
      await registrarVisitaBibliotecaDiaria(hoyISO);
    } catch {
      // Silencioso si no se pudo persistir; evitamos reabrir en la misma visita.
    }
  }

  function manejarIniciarTemporizador(libroId: number, duracionMin: number) {
    const nuevaSesion: SesionLecturaCronometrada = {
      libroId,
      iniciadaEn: Date.now(),
      duracionObjetivoMs: duracionMin * 60_000,
    };
    guardarTemporizadorLectura(nuevaSesion);
    setTemporizadorActivo(nuevaSesion);
    setMesaLecturaAbierta(false);
  }

  function manejarDescartarTemporizador() {
    limpiarTemporizadorLectura();
    setTemporizadorActivo(null);
    setMesaLecturaAbierta(false);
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

  async function manejarCrearLibroDesdeModal(valores: DatosFormularioLibro) {
    if (valores.paginasTotales === undefined) {
      throw new Error('Indicá las páginas totales del libro.');
    }
    await crearLibro({
      titulo: valores.titulo,
      autor: valores.autor,
      paginasTotales: valores.paginasTotales,
      capituloActual: valores.capituloActual,
      portada: valores.portada,
    });
    const reabrirMesa = volverAMesaTrasCrear;
    setVolverAMesaTrasCrear(false);
    emitirAvisoDespuesDeCerrar(
      () => {
        setModalCrearLibroAbierto(false);
        if (reabrirMesa) {
          setMesaLecturaAbierta(true);
        }
      },
      {
        titulo: 'Libro agregado',
        detalle: `«${valores.titulo}» ya está en tu biblioteca.`,
        tono: 'exito',
      },
    );
  }

  async function manejarCrearLibroCatalogo(valores: DatosFormularioLibro) {
    if (valores.paginasTotales === undefined) {
      throw new Error('Indicá las páginas totales del libro.');
    }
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

  async function manejarRegistrarSesionDesdeMesa(
    libro: Libro,
    valores: DatosCierreMesaLectura,
  ) {
    if (libro.id === undefined) {
      return;
    }

    const resultadoSesion = await registrarSesionLectura({
      libroId: libro.id,
      fecha: valores.fecha,
      minutos: valores.minutos,
      paginasLeidas: valores.paginasLeidas,
      capitulo: valores.capitulo,
      reflexion: valores.reflexion,
    });

    limpiarTemporizadorLectura();
    setTemporizadorActivo(null);
    setMesaLecturaAbierta(false);

    if (valores.marcarCompletado) {
      const resultadoCompletar = await completarLibro(libro.id);
      const estadoFinal = resultadoCompletar.yaCompletado
        ? resultadoSesion.estadoBiblioteca
        : resultadoCompletar.estadoBiblioteca;
      const cambioEstado =
        resultadoSesion.cambioEstado || resultadoCompletar.cambioEstado;
      const etiquetaNuevoEstado = obtenerInfoEstadoBiblioteca(
        estadoFinal,
      ).etiqueta;
      const vinculoTotal =
        resultadoSesion.puntosVinculoGanados +
        resultadoCompletar.bonificacionVinculo;
      const minutosBonoLibro =
        balance.biblioteca.bonificacionLibroCompletado.minutosEquivalentes;

      setUltimoEventoDialogo((prev) => ({
        evento: cambioEstado ? 'bibliotecaRestaurada' : 'libroCompletado',
        semilla: (prev?.semilla ?? 0) + 1,
      }));

      mostrarAviso({
        titulo: cambioEstado
          ? `¡Libro completado y Biblioteca «${etiquetaNuevoEstado}»!`
          : '¡Sesión guardada y libro completado!',
        detalle: `«${libro.titulo}» · +${minutosBonoLibro} min eq. y +${vinculoTotal} pts de vínculo con ${nombreBibliotecaria}.`,
        tono: 'restauracion',
      });
      return;
    }

    const etiquetaNuevoEstado = obtenerInfoEstadoBiblioteca(
      resultadoSesion.estadoBiblioteca,
    ).etiqueta;
    setUltimoEventoDialogo((prev) => ({
      evento: resultadoSesion.cambioEstado
        ? 'bibliotecaRestaurada'
        : 'lecturaRegistrada',
      semilla: (prev?.semilla ?? 0) + 1,
    }));
    const detalleBase = `«${libro.titulo}» · +${resultadoSesion.puntosVinculoGanados} pts de vínculo con ${nombreBibliotecaria}.`;
    mostrarAviso(
      resultadoSesion.cambioEstado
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
                style={HOTSPOTS_BIBLIOTECA.estanteria}
                onClick={() => setCatalogoAbierto(true)}
                className={CLASE_HOTSPOT}
              >
                <BookOpen
                  className="h-4 w-4 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <span>Estantería</span>
                <span className="rounded bg-superficie-alt px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-texto-secundario">
                  {datos.libros.length}
                </span>
              </button>

              <button
                type="button"
                style={HOTSPOTS_BIBLIOTECA.mesa}
                onClick={() => setMesaLecturaAbierta(true)}
                className={CLASE_HOTSPOT}
              >
                <Clock
                  className="h-4 w-4 shrink-0 text-acento"
                  aria-hidden="true"
                />
                <span>Mesa</span>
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
                <Sparkles
                  className="h-4 w-4 shrink-0 text-xp"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-medium text-texto-secundario">
                    XP Biblioteca
                  </p>
                  <p className="truncate text-sm font-bold tabular-nums text-texto sm:text-base">
                    {resumen.estadoCalculado.xpBiblioteca}
                    {resumen.estadoCalculado.xpObjetivoSiguiente !== null ? (
                      <span className="text-xs font-medium text-texto-secundario">
                        {' '}
                        / {resumen.estadoCalculado.xpObjetivoSiguiente}
                      </span>
                    ) : null}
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
                    Lectura ({resumen.librosCompletados} compl.)
                  </p>
                  <p className="truncate text-sm font-bold tabular-nums text-texto sm:text-base">
                    {resumen.minutosTotales} min ·{' '}
                    {resumen.paginasTotalesLeidas} págs.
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
          key="crear-libro-mesa"
          abierto={modalCrearLibroAbierto}
          libroEditar={null}
          onCerrar={() => {
            setModalCrearLibroAbierto(false);
            setVolverAMesaTrasCrear(false);
          }}
          onGuardar={manejarCrearLibroDesdeModal}
        />
      ) : null}

      <ModalCatalogoLibros
        abierto={catalogoAbierto}
        libros={librosOrdenados}
        sesionesPorLibro={resumen.sesionesPorLibro}
        onCerrar={() => setCatalogoAbierto(false)}
        onCrearLibro={manejarCrearLibroCatalogo}
        onEditarLibro={manejarEditarLibroCatalogo}
        onRegistrarSesion={manejarRegistrarSesionCatalogo}
        onEditarSesion={manejarEditarSesionCatalogo}
        onCompletarLibro={manejarCompletarLibroCatalogo}
        onEliminarLibro={manejarEliminarLibroCatalogo}
        onEliminarSesion={manejarEliminarSesionCatalogo}
      />

      {!cargando ? (
        <ModalMesaLectura
          abierto={mesaLecturaAbierta}
          libros={librosOrdenados}
          temporizadorActivo={temporizadorEfectivo}
          ahoraMs={ahoraMs}
          onCerrar={() => setMesaLecturaAbierta(false)}
          onAbrirAnadirLibro={() => {
            setMesaLecturaAbierta(false);
            setVolverAMesaTrasCrear(true);
            setModalCrearLibroAbierto(true);
          }}
          onIniciarTemporizador={manejarIniciarTemporizador}
          onDescartarTemporizador={manejarDescartarTemporizador}
          onRegistrarSesion={manejarRegistrarSesionDesdeMesa}
        />
      ) : null}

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
              tipo="xp"
              etiqueta="XP de Biblioteca"
              valor={
                resumen.estadoCalculado.xpObjetivoSiguiente !== null
                  ? `${resumen.estadoCalculado.xpBiblioteca} / ${resumen.estadoCalculado.xpObjetivoSiguiente}`
                  : resumen.estadoCalculado.xpBiblioteca
              }
              subtexto={
                resumen.estadoCalculado.xpObjetivoSiguiente !== null
                  ? `Etapa desde ${resumen.estadoCalculado.xpBaseEtapa} XP`
                  : 'Restauración máxima alcanzada'
              }
            />
            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Minutos leídos"
              valor={resumen.minutosTotales}
              subtexto={`+${balance.biblioteca.xp.porMinuto} XP por min`}
            />
            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Páginas leídas"
              valor={resumen.paginasTotalesLeidas}
              subtexto={`+${balance.biblioteca.xp.porPagina} XP por página`}
            />
            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Libros completados"
              valor={resumen.librosCompletados}
              subtexto={`+${balance.biblioteca.xp.bonoLibroCompletado} XP c/u`}
            />
          </div>

          {infoSiguiente &&
          resumen.estadoCalculado.xpObjetivoSiguiente !== null ? (
            <p className="text-xs text-texto-secundario">
              Próximo hito: alcanzar{' '}
              <strong className="tabular-nums text-texto">
                {resumen.estadoCalculado.xpObjetivoSiguiente} XP de Biblioteca
              </strong>{' '}
              para avanzar a «{infoSiguiente.etiqueta}».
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
        abierto={saludoDiarioAbierto}
        titulo={`Saludo de ${nombreBibliotecaria}`}
        onCerrar={() => void manejarCerrarSaludoDiario()}
        cerrarAlClickFuera
      >
        <div className="space-y-4">
          <CajaDialogo
            hablante={nombreBibliotecaria}
            sprite={obtenerSpritePersonaje('bibliotecaria')}
            expresion={entradaSaludoDiario?.expresion ?? 'feliz'}
            texto={textoSaludoDiario}
            nombreJugador={nombreJugador}
            abiertoPorDefecto={true}
            tituloResumen={`Bienvenida diaria — ${nombreBibliotecaria}`}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void manejarCerrarSaludoDiario()}
              className="min-h-11 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-95"
            >
              Continuar
            </button>
          </div>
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
