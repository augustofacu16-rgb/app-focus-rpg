import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  Play,
  Plus,
} from 'lucide-react';
import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import balance from '../../content/balance.json';
import { formatearErrorAlmacenamiento } from '../../db/respaldo';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import type { Libro } from '../../domain/tipos';
import { LIMITES_TEXTO, validarNumeroCampo, validarTextoCampo } from '../../domain/validacion';
import { AnilloTemporizador } from '../../ui/componentes/AnilloTemporizador.tsx';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { Insignia } from '../../ui/componentes/Insignia';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
import { SelectorDuracionTemporizador } from '../../ui/componentes/SelectorDuracionTemporizador';
import { resolverRuta } from '../../ui/layout/navegacion';
import { formatearDuracion } from '../expediciones/relojExpedicion';
import {
  MAX_MINUTOS_LECTURA,
  MIN_MINUTOS_LECTURA,
  PASO_MINUTOS_LECTURA,
  type SesionLecturaCronometrada,
  calcularEstadoTemporizadorLectura,
  calcularPaginasLeidasHasta,
} from './temporizadorLectura';

export interface DatosCierreMesaLectura {
  fecha: string;
  minutos: number;
  paginasLeidas: number;
  capitulo?: string;
  reflexion?: string;
  marcarCompletado: boolean;
}

export interface PropiedadesModalMesaLectura {
  abierto: boolean;
  libros: Libro[];
  temporizadorActivo: SesionLecturaCronometrada | null;
  ahoraMs: number;
  onCerrar: () => void;
  onAbrirAnadirLibro: () => void;
  onIniciarTemporizador: (libroId: number, duracionMin: number) => void;
  onDescartarTemporizador: () => void;
  onRegistrarSesion: (
    libro: Libro,
    datos: DatosCierreMesaLectura,
  ) => Promise<void>;
}

interface PropiedadesFormularioCierre {
  libro: Libro;
  minutosIniciales: number;
  onVolverALectura: () => void;
  onConfirmar: (datos: DatosCierreMesaLectura) => Promise<void>;
}

function FormularioCierreMesaLectura({
  libro,
  minutosIniciales,
  onVolverALectura,
  onConfirmar,
}: PropiedadesFormularioCierre) {
  const idPaginaFinal = useId();
  const idMinutos = useId();
  const idCapitulo = useId();
  const idReflexion = useId();
  const idCompletar = useId();

  const refPaginaFinal = useRef<HTMLInputElement>(null);
  const refMinutos = useRef<HTMLInputElement>(null);
  const refCapitulo = useRef<HTMLInputElement>(null);
  const refReflexion = useRef<HTMLTextAreaElement>(null);

  const [paginaFinalTexto, setPaginaFinalTexto] = useState(
    String(libro.paginaActual),
  );
  const [minutosTexto, setMinutosTexto] = useState(
    String(Math.max(1, Math.round(minutosIniciales))),
  );
  const [capitulo, setCapitulo] = useState(libro.capituloActual ?? '');
  const [reflexion, setReflexion] = useState('');
  const [marcarCompletado, setMarcarCompletado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<{
    paginaFinal?: string;
    minutos?: string;
    capitulo?: string;
    reflexion?: string;
    general?: string;
  }>({});

  const evaluacionPaginas = useMemo(() => {
    const limpio = paginaFinalTexto.trim();
    if (!limpio) {
      return {
        ok: false,
        paginasLeidas: 0,
        error: 'Indicá hasta qué página leíste.',
      };
    }
    const numero = Number(limpio);
    return calcularPaginasLeidasHasta(
      libro.paginaActual,
      numero,
      libro.paginasTotales,
    );
  }, [paginaFinalTexto, libro.paginaActual, libro.paginasTotales]);

  const paginaFinalNumero = Number(paginaFinalTexto.trim());
  const llegoAlFinalDelLibro =
    libro.estado === 'leyendo' &&
    libro.paginasTotales !== undefined &&
    libro.paginasTotales > 0 &&
    evaluacionPaginas.ok &&
    paginaFinalNumero === libro.paginasTotales;

  const porcentajeProyectado =
    libro.paginasTotales !== undefined &&
    libro.paginasTotales > 0 &&
    evaluacionPaginas.ok
      ? Math.min(
          100,
          Math.max(0, Math.round((paginaFinalNumero / libro.paginasTotales) * 100)),
        )
      : null;

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const nuevosErrores: typeof errores = {};
    let primerInvalido: HTMLElement | null = null;

    if (!evaluacionPaginas.ok) {
      nuevosErrores.paginaFinal =
        evaluacionPaginas.error ?? 'Ingresá una página alcanzada válida.';
      primerInvalido ??= refPaginaFinal.current;
    }

    const valMinutos = validarNumeroCampo(minutosTexto, {
      min: 1,
      entero: true,
      etiqueta: 'minutos efectivos',
      permitirVacioComoCero: false,
    });
    if (!valMinutos.ok) {
      nuevosErrores.minutos = valMinutos.error;
      primerInvalido ??= refMinutos.current;
    }

    const valCapitulo = validarTextoCampo(capitulo, {
      max: LIMITES_TEXTO.capitulo,
      etiqueta: 'capítulo',
      requerido: false,
    });
    if (!valCapitulo.ok) {
      nuevosErrores.capitulo = valCapitulo.error;
      primerInvalido ??= refCapitulo.current;
    }

    const valReflexion = validarTextoCampo(reflexion, {
      max: LIMITES_TEXTO.reflexionSesion,
      etiqueta: 'reflexión privada',
      requerido: false,
    });
    if (!valReflexion.ok) {
      nuevosErrores.reflexion = valReflexion.error;
      primerInvalido ??= refReflexion.current;
    }

    if (
      Object.keys(nuevosErrores).length > 0 ||
      !evaluacionPaginas.ok ||
      valMinutos.numero === undefined
    ) {
      setErrores(nuevosErrores);
      primerInvalido?.focus();
      return;
    }

    setErrores({});
    setGuardando(true);
    try {
      await onConfirmar({
        fecha: obtenerFechaLocalISO(),
        minutos: valMinutos.numero,
        paginasLeidas: evaluacionPaginas.paginasLeidas,
        capitulo: valCapitulo.valorLimpio || undefined,
        reflexion: valReflexion.valorLimpio || undefined,
        marcarCompletado: llegoAlFinalDelLibro && marcarCompletado,
      });
    } catch (err) {
      setErrores({
        general: formatearErrorAlmacenamiento(
          err,
          'No se pudo guardar la sesión de lectura.',
        ),
      });
    } finally {
      setGuardando(false);
    }
  }

  const bono = balance.biblioteca.bonificacionLibroCompletado;

  return (
    <form noValidate onSubmit={manejarEnvio} className="space-y-4">
      <div className="rounded-xl border border-borde bg-superficie-alt/60 p-3.5 text-sm">
        <p className="font-semibold text-texto">{libro.titulo}</p>
        <p className="mt-0.5 text-xs tabular-nums text-texto-secundario">
          Página previa: {libro.paginaActual}
          {libro.paginasTotales !== undefined && libro.paginasTotales > 0
            ? ` / ${libro.paginasTotales} págs.`
            : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor={idPaginaFinal}
            className="block text-sm font-medium text-texto"
          >
            Leí hasta la página *
          </label>
          <input
            ref={refPaginaFinal}
            id={idPaginaFinal}
            type="text"
            inputMode="numeric"
            required
            autoFocus
            value={paginaFinalTexto}
            onChange={(e) => {
              const valor = e.target.value;
              if (valor.includes('-')) {
                setErrores((prev) => ({
                  ...prev,
                  paginaFinal: 'No se permiten números negativos.',
                }));
                return;
              }
              setPaginaFinalTexto(valor);
              if (errores.paginaFinal) {
                setErrores((prev) => ({ ...prev, paginaFinal: undefined }));
              }
            }}
            aria-invalid={Boolean(errores.paginaFinal)}
            aria-describedby={
              errores.paginaFinal ? `${idPaginaFinal}-error` : undefined
            }
            className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
          />
          <MensajeErrorCampo
            id={`${idPaginaFinal}-error`}
            mensaje={errores.paginaFinal}
          />
          {evaluacionPaginas.ok ? (
            <p
              aria-live="polite"
              className="text-xs font-medium tabular-nums text-restauracion"
            >
              Avance en esta sesión: +{evaluacionPaginas.paginasLeidas}{' '}
              {evaluacionPaginas.paginasLeidas === 1 ? 'página' : 'páginas'}
              {porcentajeProyectado !== null
                ? ` (${porcentajeProyectado}% del libro)`
                : ''}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={idMinutos}
            className="block text-sm font-medium text-texto"
          >
            Minutos efectivos *
          </label>
          <input
            ref={refMinutos}
            id={idMinutos}
            type="text"
            inputMode="numeric"
            required
            value={minutosTexto}
            onChange={(e) => {
              const valor = e.target.value;
              if (valor.includes('-')) {
                setErrores((prev) => ({
                  ...prev,
                  minutos: 'No se permiten números negativos en minutos efectivos.',
                }));
                return;
              }
              setMinutosTexto(valor);
              if (errores.minutos) {
                setErrores((prev) => ({ ...prev, minutos: undefined }));
              }
            }}
            aria-invalid={Boolean(errores.minutos)}
            aria-describedby={
              errores.minutos ? `${idMinutos}-error` : undefined
            }
            className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
          />
          <MensajeErrorCampo
            id={`${idMinutos}-error`}
            mensaje={errores.minutos}
          />
        </div>
      </div>

      {llegoAlFinalDelLibro ? (
        <label
          htmlFor={idCompletar}
          className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-restauracion/50 bg-superficie-alt/70 p-3.5 text-sm text-texto"
        >
          <input
            id={idCompletar}
            type="checkbox"
            checked={marcarCompletado}
            onChange={(e) => setMarcarCompletado(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-restauracion"
          />
          <span className="space-y-0.5">
            <span className="block font-semibold">
              Marcar «{libro.titulo}» como completado
            </span>
            <span className="block text-xs text-texto-secundario">
              Llegaste a la página {libro.paginasTotales}. Bonificación: +
              {bono.minutosEquivalentes} min eq. y +
              {bono.puntosVinculoBibliotecaria} pts de vínculo.
            </span>
          </span>
        </label>
      ) : null}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={idCapitulo}
            className="block text-sm font-medium text-texto"
          >
            Capítulo (opcional)
          </label>
          <span className="text-xs tabular-nums text-texto-secundario">
            {capitulo.length} / {LIMITES_TEXTO.capitulo}
          </span>
        </div>
        <input
          ref={refCapitulo}
          id={idCapitulo}
          type="text"
          maxLength={LIMITES_TEXTO.capitulo}
          value={capitulo}
          onChange={(e) => {
            setCapitulo(e.target.value);
            if (errores.capitulo) {
              setErrores((prev) => ({ ...prev, capitulo: undefined }));
            }
          }}
          aria-invalid={Boolean(errores.capitulo)}
          aria-describedby={
            errores.capitulo ? `${idCapitulo}-error` : undefined
          }
          placeholder="Ej.: Cap. 4"
          className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
        />
        <MensajeErrorCampo
          id={`${idCapitulo}-error`}
          mensaje={errores.capitulo}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={idReflexion}
            className="block text-sm font-medium text-texto"
          >
            Reflexión privada (opcional)
          </label>
          <span className="text-xs tabular-nums text-texto-secundario">
            {reflexion.length} / {LIMITES_TEXTO.reflexionSesion}
          </span>
        </div>
        <textarea
          ref={refReflexion}
          id={idReflexion}
          rows={3}
          maxLength={LIMITES_TEXTO.reflexionSesion}
          value={reflexion}
          onChange={(e) => {
            setReflexion(e.target.value);
            if (errores.reflexion) {
              setErrores((prev) => ({ ...prev, reflexion: undefined }));
            }
          }}
          aria-invalid={Boolean(errores.reflexion)}
          aria-describedby={
            errores.reflexion ? `${idReflexion}-error` : undefined
          }
          placeholder="Anotá una idea, cita o sensación de esta sesión…"
          className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
        />
        <MensajeErrorCampo
          id={`${idReflexion}-error`}
          mensaje={errores.reflexion}
        />
        <p className="flex items-center gap-1.5 text-xs text-texto-secundario">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Tu reflexión se guarda únicamente en este dispositivo (sin enviarse a
            servidores).
          </span>
        </p>
      </div>

      <MensajeErrorCampo mensaje={errores.general} />

      <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
        <button
          type="button"
          onClick={onVolverALectura}
          className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
        >
          Seguir leyendo
        </button>
        <button
          type="submit"
          disabled={guardando}
          className="min-h-11 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto disabled:opacity-60"
        >
          {guardando ? 'Guardando…' : 'Guardar sesión'}
        </button>
      </div>
    </form>
  );
}

/**
 * Flujo completo de la Mesa de Lectura:
 * 1) Configuración (libro en lectura + temporizador de 5 a 180 min en pasos de 5).
 * 2) Sesión bloqueada en `<dialog>` nativo a pantalla completa (`closedby="none"`, guardia `hashchange` y aviso `Esc`).
 * 3) Cierre guiado «¿Hasta qué página leíste?» con avance en vivo y opción de completar el libro.
 */
export function ModalMesaLectura({
  abierto,
  libros,
  temporizadorActivo,
  ahoraMs,
  onCerrar,
  onAbrirAnadirLibro,
  onIniciarTemporizador,
  onDescartarTemporizador,
  onRegistrarSesion,
}: PropiedadesModalMesaLectura) {
  const idSelectLibro = useId();
  const idTituloBloqueado = useId();
  const idDescripcionBloqueado = useId();
  const refDialogoBloqueado = useRef<HTMLDialogElement>(null);

  const librosLeyendo = useMemo(
    () => libros.filter((libro) => libro.estado === 'leyendo'),
    [libros],
  );

  const [libroSeleccionadoId, setLibroSeleccionadoId] = useState<number | null>(
    null,
  );
  const [duracionMin, setDuracionMin] = useState<number>(25);
  const [mostrandoCierre, setMostrandoCierre] = useState(false);
  const [minutosCierreSugeridos, setMinutosCierreSugeridos] = useState(1);
  const [confirmandoInterrupcion, setConfirmandoInterrupcion] = useState(false);
  const [motivoBloqueoAviso, setMotivoBloqueoAviso] = useState<
    'esc' | 'ruta' | null
  >(null);

  const [temporizadorPrevio, setTemporizadorPrevio] =
    useState<SesionLecturaCronometrada | null>(temporizadorActivo);
  if (temporizadorActivo !== temporizadorPrevio) {
    setTemporizadorPrevio(temporizadorActivo);
    if (!temporizadorActivo) {
      setMostrandoCierre(false);
      setConfirmandoInterrupcion(false);
      setMotivoBloqueoAviso(null);
    }
  }

  const libroElegido = useMemo(() => {
    if (librosLeyendo.length === 0) {
      return null;
    }
    if (libroSeleccionadoId !== null) {
      const encontrado = librosLeyendo.find(
        (libro) => libro.id === libroSeleccionadoId,
      );
      if (encontrado) {
        return encontrado;
      }
    }
    return librosLeyendo[0];
  }, [librosLeyendo, libroSeleccionadoId]);

  const libroTemporizador = useMemo(() => {
    if (!temporizadorActivo) {
      return null;
    }
    return (
      libros.find((libro) => libro.id === temporizadorActivo.libroId) ?? null
    );
  }, [temporizadorActivo, libros]);

  const estadoTemporizador = useMemo(() => {
    if (!temporizadorActivo || !libroTemporizador) {
      return null;
    }
    return calcularEstadoTemporizadorLectura(temporizadorActivo, ahoraMs);
  }, [temporizadorActivo, libroTemporizador, ahoraMs]);

  const sesionActiva = Boolean(temporizadorActivo && libroTemporizador);
  const bloqueadoAbierto = sesionActiva && !mostrandoCierre;
  const cierreAbierto = sesionActiva && mostrandoCierre;
  const configAbierta = abierto && !sesionActiva;

  // Sincronizar el `<dialog>` nativo de pantalla completa para la sesión bloqueada.
  useEffect(() => {
    const dialogo = refDialogoBloqueado.current;
    if (!dialogo) {
      return;
    }

    if (bloqueadoAbierto && !dialogo.open) {
      dialogo.showModal();
    } else if (!bloqueadoAbierto && dialogo.open) {
      dialogo.close();
    }
  }, [bloqueadoAbierto]);

  // Guardia de hashchange para impedir salir de #/biblioteca mientras la sesión esté activa.
  useEffect(() => {
    if (!sesionActiva) {
      return;
    }

    const protegerRuta = () => {
      const ruta = resolverRuta(window.location.hash);
      if (ruta && ruta.vista !== 'biblioteca') {
        window.location.hash = '#/biblioteca';
        setMotivoBloqueoAviso('ruta');
      }
    };

    window.addEventListener('hashchange', protegerRuta);
    return () => window.removeEventListener('hashchange', protegerRuta);
  }, [sesionActiva]);

  function abrirCierreLectura() {
    if (!estadoTemporizador) {
      return;
    }
    setMinutosCierreSugeridos(estadoTemporizador.minutosSugeridos);
    setConfirmandoInterrupcion(false);
    setMostrandoCierre(true);
  }

  function manejarConfirmarInterrupcion() {
    setConfirmandoInterrupcion(false);
    setMotivoBloqueoAviso(null);
    setMostrandoCierre(false);
    onDescartarTemporizador();
  }

  const duracionObjetivoMs =
    temporizadorActivo?.duracionObjetivoMs ?? duracionMin * 60_000;

  const porcentajeLibroActivo =
    libroTemporizador?.paginasTotales !== undefined &&
    libroTemporizador.paginasTotales > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              (libroTemporizador.paginaActual / libroTemporizador.paginasTotales) *
                100,
            ),
          ),
        )
      : null;

  return (
    <>
      <DialogoModal
        abierto={configAbierta}
        titulo="Mesa de lectura"
        descripcion="Elegí un libro en lectura y configurá el temporizador para tu sesión."
        onCerrar={onCerrar}
        cerrarAlClickFuera
        className="w-[min(94vw,36rem)]"
      >
        {librosLeyendo.length === 0 ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-borde bg-superficie-alt">
              <BookOpen
                className="h-6 w-6 text-texto-secundario"
                aria-hidden="true"
              />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-texto">
                No tenés libros en lectura
              </h3>
              <p className="text-sm text-texto-secundario">
                Agregá un libro a tu estantería para iniciar una sesión con
                temporizador en la mesa.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={onCerrar}
                className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={onAbrirAnadirLibro}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-95"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Añadir libro
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor={idSelectLibro}
                className="block text-sm font-medium text-texto"
              >
                Libro en lectura
              </label>
              <select
                id={idSelectLibro}
                value={libroElegido?.id ?? ''}
                onChange={(e) => setLibroSeleccionadoId(Number(e.target.value))}
                className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto"
              >
                {librosLeyendo.map((libro) => (
                  <option key={libro.id} value={libro.id}>
                    {libro.titulo}
                    {libro.autor ? ` — ${libro.autor}` : ''}
                  </option>
                ))}
              </select>
              {libroElegido ? (
                <p className="text-xs tabular-nums text-texto-secundario">
                  Progreso actual:{' '}
                  {libroElegido.paginasTotales !== undefined &&
                  libroElegido.paginasTotales > 0
                    ? `${Math.min(100, Math.max(0, Math.round((libroElegido.paginaActual / libroElegido.paginasTotales) * 100)))}% · ${libroElegido.paginaActual} / ${libroElegido.paginasTotales} págs.`
                    : `Página ${libroElegido.paginaActual}`}
                </p>
              ) : null}
            </div>

            <SelectorDuracionTemporizador
              valorMinutos={duracionMin}
              onCambiarMinutos={setDuracionMin}
              leyenda="Duración del temporizador"
              min={MIN_MINUTOS_LECTURA}
              max={MAX_MINUTOS_LECTURA}
              paso={PASO_MINUTOS_LECTURA}
            />

            <p className="flex items-start gap-2 rounded-xl border border-borde bg-superficie-alt/40 px-3 py-2.5 text-xs text-texto-secundario">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-acento" aria-hidden="true" />
              <span>
                Al iniciar, la mesa bloqueará la navegación para ayudarte a
                sostener el enfoque hasta terminar o interrumpir la sesión.
              </span>
            </p>

            <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
              <button
                type="button"
                onClick={onCerrar}
                className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!libroElegido || libroElegido.id === undefined}
                onClick={() => {
                  if (libroElegido?.id !== undefined) {
                    setMotivoBloqueoAviso(null);
                    setConfirmandoInterrupcion(false);
                    onIniciarTemporizador(libroElegido.id, duracionMin);
                  }
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-95 disabled:opacity-60"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Iniciar lectura
              </button>
            </div>
          </div>
        )}
      </DialogoModal>

      <dialog
        ref={refDialogoBloqueado}
        className="lectura-bloqueada-dialog"
        aria-labelledby={idTituloBloqueado}
        aria-describedby={idDescripcionBloqueado}
        onCancel={(evento) => {
          evento.preventDefault();
          setMotivoBloqueoAviso('esc');
        }}
        {...({ closedby: 'none' } as Record<string, string>)}
      >
        {libroTemporizador && estadoTemporizador ? (
          <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-between gap-6 px-4 py-6 sm:px-8 sm:py-8">
            <header className="space-y-3 text-center">
              <div className="flex justify-center">
                <Insignia
                  tono={
                    estadoTemporizador.objetivoAlcanzado
                      ? 'restauracion'
                      : 'acento'
                  }
                >
                  {estadoTemporizador.objetivoAlcanzado
                    ? 'Objetivo cumplido'
                    : 'Sesión de lectura en curso'}
                </Insignia>
              </div>

              <div className="space-y-1">
                <h2
                  id={idTituloBloqueado}
                  className="text-xl font-bold leading-snug text-texto sm:text-2xl"
                >
                  {libroTemporizador.titulo}
                </h2>
                {libroTemporizador.autor ? (
                  <p className="text-sm text-texto-secundario">
                    {libroTemporizador.autor}
                  </p>
                ) : null}
                <p className="text-xs font-medium tabular-nums text-texto-secundario">
                  {libroTemporizador.paginasTotales !== undefined &&
                  libroTemporizador.paginasTotales > 0
                    ? `Progreso actual: ${porcentajeLibroActivo ?? 0}% · ${libroTemporizador.paginaActual} / ${libroTemporizador.paginasTotales} págs.`
                    : `Página actual: ${libroTemporizador.paginaActual}`}
                </p>
              </div>

              <p
                id={idDescripcionBloqueado}
                role={motivoBloqueoAviso ? 'alert' : undefined}
                className={[
                  'mx-auto flex max-w-lg items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs transition-colors sm:text-sm',
                  motivoBloqueoAviso
                    ? 'border-acento bg-superficie text-texto font-medium'
                    : 'border-borde bg-superficie-alt/70 text-texto-secundario',
                ].join(' ')}
              >
                {motivoBloqueoAviso ? (
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-acento"
                    aria-hidden="true"
                  />
                ) : (
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {motivoBloqueoAviso === 'esc'
                    ? 'Salida bloqueada al pulsar Esc: usá «Terminar y registrar lectura» o «Interrumpir sesión» para cerrar la mesa.'
                    : motivoBloqueoAviso === 'ruta'
                      ? 'Navegación bloqueada: terminá o interrumpí la sesión antes de salir de la Biblioteca.'
                      : 'Navegación bloqueada durante la sesión. Terminá o interrumpí para volver a la biblioteca.'}
                </span>
              </p>
            </header>

            <div className="flex flex-col items-center justify-center py-2">
              <AnilloTemporizador
                valor={Math.min(
                  estadoTemporizador.transcurridoMs,
                  duracionObjetivoMs,
                )}
                maximo={duracionObjetivoMs}
                textoPrincipal={
                  estadoTemporizador.objetivoAlcanzado
                    ? formatearDuracion(
                        estadoTemporizador.transcurridoMs,
                        'transcurrido',
                      )
                    : formatearDuracion(
                        estadoTemporizador.restanteMs ?? 0,
                        'restante',
                      )
                }
                etiquetaEstado={
                  estadoTemporizador.objetivoAlcanzado
                    ? 'Tiempo cumplido'
                    : 'Tiempo restante'
                }
                subtexto={`${formatearDuracion(estadoTemporizador.transcurridoMs, 'transcurrido')} / ${formatearDuracion(duracionObjetivoMs, 'transcurrido')}`}
                etiquetaAccesible={`Progreso de lectura para ${libroTemporizador.titulo}`}
                finalizada={estadoTemporizador.objetivoAlcanzado}
                tamano={240}
              />
            </div>

            <footer className="space-y-3 border-t border-borde pt-4">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={abrirCierreLectura}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-5 py-2.5 text-sm font-semibold text-acento-texto hover:opacity-95"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {estadoTemporizador.objetivoAlcanzado
                    ? 'Registrar hasta qué página leí'
                    : 'Terminar y registrar lectura'}
                </button>

                <button
                  type="button"
                  disabled={confirmandoInterrupcion}
                  onClick={() => setConfirmandoInterrupcion(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-vinculo/60 bg-superficie-alt px-4 py-2.5 text-sm font-semibold text-texto hover:border-vinculo disabled:opacity-50"
                >
                  <Flag className="h-4 w-4 text-vinculo" aria-hidden="true" />
                  Interrumpir sesión
                </button>
              </div>

              <div className="flex min-h-[5.5rem] items-center justify-center rounded-xl border border-borde bg-superficie px-4 py-3">
                {confirmandoInterrupcion ? (
                  <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
                    <p className="text-center text-sm font-medium text-texto sm:text-left">
                      ¿Interrumpir sesión sin guardar esta lectura?
                    </p>
                    <div className="flex shrink-0 flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        autoFocus
                        onClick={() => setConfirmandoInterrupcion(false)}
                        className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-semibold text-texto hover:border-acento"
                      >
                        Seguir leyendo
                      </button>
                      <button
                        type="button"
                        onClick={manejarConfirmarInterrupcion}
                        className="min-h-11 rounded-lg bg-red-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-red-800"
                      >
                        Confirmar interrupción
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-center text-xs text-texto-secundario">
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Tu sesión sigue corriendo en este dispositivo aunque
                      recargues la página.
                    </span>
                  </p>
                )}
              </div>
            </footer>
          </div>
        ) : null}
      </dialog>

      <DialogoModal
        abierto={cierreAbierto}
        titulo="¿Hasta qué página leíste?"
        descripcion={libroTemporizador?.titulo}
        onCerrar={() => setMostrandoCierre(false)}
        className="w-[min(94vw,36rem)]"
      >
        {libroTemporizador && temporizadorActivo ? (
          <FormularioCierreMesaLectura
            key={`cierre-${libroTemporizador.id}-${temporizadorActivo.iniciadaEn}`}
            libro={libroTemporizador}
            minutosIniciales={minutosCierreSugeridos}
            onVolverALectura={() => setMostrandoCierre(false)}
            onConfirmar={async (datos) => {
              await onRegistrarSesion(libroTemporizador, datos);
              setMostrandoCierre(false);
            }}
          />
        ) : null}
      </DialogoModal>
    </>
  );
}
