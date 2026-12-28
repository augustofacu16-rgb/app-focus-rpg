import {
  ImageOff,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import personajesContenido from '../../content/personajes.json';
import {
  type Cinematica,
  calcularEsperaModoAutomaticoMs,
  interpolarTextoCinematica,
  obtenerFondoEfectivoPaso,
  type PosicionEscenaCinematica,
  resolverActoresPaso,
} from '../../domain/cinematicas';
import {
  resolverCandidatosSprite,
  resolverRutaFondo,
} from './resolucionAssets';

/** Motivo por el cual finalizó la reproducción de una cinemática. */
export type MotivoCierreCinematica = 'completada' | 'saltada' | 'cerrada';

/** Propiedades del reproductor modal de cinemáticas estilo novela visual. */
export interface PropiedadesReproductorCinematica {
  cinematica: Cinematica | null;
  nombreJugador?: string;
  onFinalizar: (motivo: MotivoCierreCinematica) => void;
}

interface DefinicionPersonajeContenido {
  id: string;
  nombre: string;
  rol: string;
  sprite?: string;
}

const CATALOGO_PERSONAJES = new Map<string, DefinicionPersonajeContenido>(
  (personajesContenido as DefinicionPersonajeContenido[]).map((pj) => [
    pj.id,
    pj,
  ]),
);

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

const CLASE_POSICION_ACTOR: Record<PosicionEscenaCinematica, string> = {
  izquierda: 'left-[20%] sm:left-[22%]',
  centro: 'left-1/2',
  derecha: 'left-[80%] sm:left-[78%]',
};

const INTERVALO_TYPEWRITER_MS = 22;

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

interface PropiedadesSpritePersonaje {
  nombre: string;
  sprite?: string;
  expresion?: string;
}

function SpritePersonajeEscena({
  nombre,
  sprite,
  expresion,
}: PropiedadesSpritePersonaje) {
  const candidatos = resolverCandidatosSprite(sprite, expresion);
  const claveCandidatos = candidatos.join('|');
  const [estadoFallo, setEstadoFallo] = useState<{
    clave: string;
    indice: number;
  }>({ clave: claveCandidatos, indice: 0 });

  const indiceActual =
    estadoFallo.clave === claveCandidatos ? estadoFallo.indice : 0;
  const rutaActual = candidatos[indiceActual] ?? null;

  if (!rutaActual) {
    return (
      <div
        className="flex h-44 w-32 flex-col items-center justify-center gap-2 rounded-2xl border px-3 text-center shadow-xl sm:h-64 sm:w-44"
        style={{
          backgroundColor: 'var(--cinematica-placa-fondo)',
          borderColor: 'var(--cinematica-caja-borde)',
          color: 'var(--cinematica-texto)',
        }}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-current/30 text-lg font-bold">
          {obtenerIniciales(nombre)}
        </span>
        <span className="text-xs font-semibold">{nombre}</span>
      </div>
    );
  }

  return (
    <img
      src={rutaActual}
      alt={expresion ? `${nombre} (${expresion})` : nombre}
      className="max-h-full w-auto max-w-full object-contain object-bottom drop-shadow-[0_14px_28px_rgba(2,6,23,0.78)] select-none"
      draggable={false}
      onError={() =>
        setEstadoFallo({
          clave: claveCandidatos,
          indice: indiceActual + 1,
        })
      }
    />
  );
}

interface PropiedadesEscenarioActivo {
  cinematica: Cinematica;
  nombreJugador?: string;
  idTitulo: string;
  reducirMovimiento: boolean;
  refBotonAuto: RefObject<HTMLButtonElement | null>;
  onSolicitarCierre: (motivo: MotivoCierreCinematica) => void;
}

function EscenarioActivo({
  cinematica,
  nombreJugador,
  idTitulo,
  reducirMovimiento,
  refBotonAuto,
  onSolicitarCierre,
}: PropiedadesEscenarioActivo) {
  const [indice, setIndice] = useState(0);
  const [modoAutomatico, setModoAutomatico] = useState(false);
  const [fondoFallidoRuta, setFondoFallidoRuta] = useState<string | null>(null);
  const refSolicitarCierre = useRef(onSolicitarCierre);

  useEffect(() => {
    refSolicitarCierre.current = onSolicitarCierre;
  }, [onSolicitarCierre]);

  const totalPasos = cinematica.pasos.length;
  const indiceSeguro = Math.min(Math.max(indice, 0), totalPasos - 1);
  const pasoActual = cinematica.pasos[indiceSeguro];
  const esUltimo = indiceSeguro === totalPasos - 1;

  const textoCompleto = useMemo(
    () => interpolarTextoCinematica(pasoActual.texto, nombreJugador),
    [pasoActual.texto, nombreJugador],
  );

  const clavePaso = `${cinematica.id}:${pasoActual.id}:${indiceSeguro}`;
  const [estadoEscritura, setEstadoEscritura] = useState<{
    clave: string;
    cantidad: number;
  }>(() => ({
    clave: clavePaso,
    cantidad: reducirMovimiento ? textoCompleto.length : 0,
  }));

  const cantidadActual = reducirMovimiento
    ? textoCompleto.length
    : estadoEscritura.clave === clavePaso
      ? Math.min(estadoEscritura.cantidad, textoCompleto.length)
      : 0;
  const lineaCompleta = cantidadActual >= textoCompleto.length;

  useEffect(() => {
    if (reducirMovimiento || lineaCompleta) {
      return;
    }

    const intervalo = window.setInterval(() => {
      setEstadoEscritura((prev) => {
        const base = prev.clave === clavePaso ? prev.cantidad : 0;
        const siguiente = Math.min(textoCompleto.length, base + 1);
        return { clave: clavePaso, cantidad: siguiente };
      });
    }, INTERVALO_TYPEWRITER_MS);

    return () => window.clearInterval(intervalo);
  }, [clavePaso, lineaCompleta, reducirMovimiento, textoCompleto.length]);

  useEffect(() => {
    if (!modoAutomatico || !lineaCompleta) {
      return;
    }

    const esperaMs = calcularEsperaModoAutomaticoMs(
      textoCompleto,
      pasoActual.pausaSugeridaMs,
    );

    const temporizador = window.setTimeout(() => {
      if (esUltimo) {
        refSolicitarCierre.current('completada');
        return;
      }
      setIndice((actual) => Math.min(totalPasos - 1, actual + 1));
    }, esperaMs);

    return () => window.clearTimeout(temporizador);
  }, [
    modoAutomatico,
    lineaCompleta,
    clavePaso,
    textoCompleto,
    pasoActual.pausaSugeridaMs,
    esUltimo,
    totalPasos,
  ]);

  const fondoEfectivo = obtenerFondoEfectivoPaso(
    cinematica.pasos,
    indiceSeguro,
  );
  const rutaFondo = resolverRutaFondo(fondoEfectivo);
  const mostrarFondo = rutaFondo !== null && fondoFallidoRuta !== rutaFondo;
  const corteInstantaneo =
    reducirMovimiento || pasoActual.transicionFondo === 'corte';

  const actores = useMemo(() => resolverActoresPaso(pasoActual), [pasoActual]);

  const hablanteInfo = useMemo(() => {
    if (!pasoActual.hablanteId) {
      return null;
    }
    const def = CATALOGO_PERSONAJES.get(pasoActual.hablanteId);
    const nombre = def?.nombre ?? pasoActual.hablanteId;
    const rol = def ? (ETIQUETAS_ROL[def.rol] ?? def.rol) : undefined;
    return { nombre, rol };
  }, [pasoActual.hablanteId]);

  function completarLinea() {
    setEstadoEscritura({
      clave: clavePaso,
      cantidad: textoCompleto.length,
    });
  }

  function avanzarPaso() {
    if (esUltimo) {
      onSolicitarCierre('completada');
      return;
    }
    setIndice((actual) => Math.min(totalPasos - 1, actual + 1));
  }

  function avanzarOCompletar() {
    if (!lineaCompleta) {
      completarLinea();
      return;
    }
    avanzarPaso();
  }

  function manejarClickEscena(evento: MouseEvent<HTMLDivElement>) {
    const objetivo = evento.target;
    if (
      objetivo instanceof Element &&
      objetivo.closest('button, a, input, textarea, select')
    ) {
      return;
    }
    avanzarOCompletar();
  }

  function manejarTeclado(evento: KeyboardEvent<HTMLDivElement>) {
    if (evento.key === 'ArrowRight') {
      evento.preventDefault();
      avanzarOCompletar();
      return;
    }

    if (evento.key === 'Enter' || evento.key === ' ') {
      const objetivo = evento.target;
      if (
        objetivo instanceof Element &&
        objetivo.closest('button, a, input, textarea, select')
      ) {
        return;
      }
      evento.preventDefault();
      avanzarOCompletar();
    }
  }

  return (
    <div
      onClick={manejarClickEscena}
      onKeyDown={manejarTeclado}
      className="relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden select-none"
    >
      {/* Capa de fondo a pantalla completa */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-slate-950">
        <AnimatePresence initial={false} mode="sync">
          {mostrarFondo ? (
            <motion.img
              key={rutaFondo}
              src={rutaFondo}
              alt=""
              aria-hidden="true"
              initial={corteInstantaneo ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={corteInstantaneo ? { opacity: 0 } : { opacity: 0 }}
              transition={
                corteInstantaneo
                  ? { duration: 0 }
                  : { duration: 0.35, ease: 'easeOut' }
              }
              onError={() => setFondoFallidoRuta(rutaFondo)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <motion.div
              key="fondo-respaldo"
              initial={corteInstantaneo ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={
                corteInstantaneo
                  ? { duration: 0 }
                  : { duration: 0.25, ease: 'easeOut' }
              }
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900 p-6 text-center"
              style={{ color: 'var(--cinematica-texto-secundario)' }}
            >
              <ImageOff className="h-9 w-9 opacity-75" aria-hidden="true" />
              <p className="text-sm font-medium">
                {fondoEfectivo
                  ? `Escenario sin ilustración (${fondoEfectivo})`
                  : 'Escenario sin fondo'}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gradiente sutil para asegurar legibilidad de barra superior y cuadro inferior */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-transparent to-slate-950/85"
        />
      </div>

      {/* Barra superior discreta */}
      <header className="relative z-30 flex shrink-0 items-center justify-between gap-3 px-3 pt-3 sm:px-6 sm:pt-4">
        <div
          className="flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--cinematica-caja-fondo)',
            borderColor: 'var(--cinematica-caja-borde)',
          }}
        >
          <h1
            id={idTitulo}
            className="truncate text-sm font-semibold sm:text-base"
            style={{ color: 'var(--cinematica-texto)' }}
          >
            {cinematica.titulo}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            ref={refBotonAuto}
            type="button"
            autoFocus
            aria-pressed={modoAutomatico}
            aria-label={
              modoAutomatico
                ? 'Modo automático: activo'
                : 'Modo automático: inactivo'
            }
            onClick={() => setModoAutomatico((activo) => !activo)}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition-opacity hover:opacity-90 sm:text-sm"
            style={{
              backgroundColor: modoAutomatico
                ? 'var(--cinematica-placa-fondo)'
                : 'var(--cinematica-caja-fondo)',
              borderColor: 'var(--cinematica-caja-borde)',
              color: 'var(--cinematica-texto)',
            }}
          >
            {modoAutomatico ? (
              <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{modoAutomatico ? 'Pausar auto' : 'Auto'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSolicitarCierre('saltada')}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition-opacity hover:opacity-90 sm:text-sm"
            style={{
              backgroundColor: 'var(--cinematica-caja-fondo)',
              borderColor: 'var(--cinematica-caja-borde)',
              color: 'var(--cinematica-texto)',
            }}
          >
            <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Saltar cinemática</span>
          </button>
        </div>
      </header>

      {/* Capa de personajes sobre el escenario */}
      <div className="pointer-events-none relative z-10 mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {actores.map((actor) => {
            const def = CATALOGO_PERSONAJES.get(actor.personajeId);
            const nombre = def?.nombre ?? actor.personajeId;

            return (
              <motion.figure
                key={actor.personajeId}
                layout={!reducirMovimiento}
                initial={
                  reducirMovimiento
                    ? { opacity: actor.activo ? 1 : 0.65 }
                    : { opacity: 0, y: 18 }
                }
                animate={{
                  opacity: actor.activo ? 1 : 0.65,
                  y: 0,
                  scale: actor.activo ? 1 : 0.94,
                  filter: actor.activo ? 'brightness(1)' : 'brightness(0.72)',
                }}
                exit={
                  reducirMovimiento ? { opacity: 0 } : { opacity: 0, y: 16 }
                }
                transition={
                  reducirMovimiento
                    ? { duration: 0 }
                    : { duration: 0.28, ease: 'easeOut' }
                }
                style={{ transformOrigin: 'bottom center' }}
                className={[
                  'absolute bottom-0 flex h-[min(92%,24rem)] w-[38vw] max-w-[11.5rem] -translate-x-1/2 items-end justify-center sm:h-[min(94%,32rem)] sm:w-[min(30vw,19rem)] sm:max-w-[19rem] md:w-[min(26vw,21rem)] md:max-w-[21rem]',
                  CLASE_POSICION_ACTOR[actor.posicion],
                  actor.activo ? 'z-20' : 'z-10',
                ].join(' ')}
              >
                <SpritePersonajeEscena
                  nombre={nombre}
                  sprite={def?.sprite}
                  expresion={actor.expresion}
                />
              </motion.figure>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Cuadro de diálogo oscuro inferior */}
      <div className="relative z-30 mx-auto w-full max-w-4xl shrink-0 px-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:px-6">
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {hablanteInfo
            ? `${hablanteInfo.nombre}: ${textoCompleto}`
            : textoCompleto}
        </div>

        <div
          className="relative rounded-2xl border p-4 shadow-2xl backdrop-blur-md sm:p-5"
          style={{
            backgroundColor: 'var(--cinematica-caja-fondo)',
            borderColor: 'var(--cinematica-caja-borde)',
            color: 'var(--cinematica-texto)',
          }}
        >
          {hablanteInfo ? (
            <div
              className="mb-2.5 inline-flex flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 shadow-md"
              style={{
                backgroundColor: 'var(--cinematica-placa-fondo)',
                borderColor: 'var(--cinematica-caja-borde)',
              }}
            >
              <span
                className="text-sm font-bold sm:text-base"
                style={{ color: 'var(--cinematica-texto)' }}
              >
                {hablanteInfo.nombre}
              </span>
              {hablanteInfo.rol ? (
                <span
                  className="text-xs font-medium"
                  style={{ color: 'var(--cinematica-texto-secundario)' }}
                >
                  · {hablanteInfo.rol}
                </span>
              ) : null}
            </div>
          ) : null}

          <p
            className="min-h-[4.5rem] text-sm leading-relaxed sm:min-h-[3.75rem] sm:text-base"
            style={{ color: 'var(--cinematica-texto)' }}
          >
            <span aria-hidden="true">
              {textoCompleto.slice(0, cantidadActual)}
            </span>
            <span className="sr-only">{textoCompleto}</span>
          </p>

          <div
            className="mt-3 flex items-center justify-end border-t pt-2.5"
            style={{ borderColor: 'var(--cinematica-caja-borde)' }}
          >
            <p
              className="text-xs font-medium"
              style={{ color: 'var(--cinematica-texto-secundario)' }}
            >
              {modoAutomatico
                ? 'Modo automático activo'
                : esUltimo
                  ? 'Tocá para finalizar'
                  : 'Tocá o pulsá la pantalla para continuar'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Reproductor modal a pantalla completa para cinemáticas estilo novela visual. */
export function ReproductorCinematica({
  cinematica,
  nombreJugador,
  onFinalizar,
}: PropiedadesReproductorCinematica) {
  const refDialogo = useRef<HTMLDialogElement>(null);
  const refBotonAuto = useRef<HTMLButtonElement>(null);
  const motivoCierreRef = useRef<MotivoCierreCinematica>('cerrada');
  const notificadoCierreRef = useRef(false);
  const idTitulo = useId();
  const reducirMovimiento = Boolean(useReducedMotion());
  const abierto = Boolean(cinematica);

  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!dialogo) {
      return;
    }

    if (abierto) {
      motivoCierreRef.current = 'cerrada';
      notificadoCierreRef.current = false;
      if (!dialogo.open) {
        dialogo.showModal();
      }
      refBotonAuto.current?.focus();
    } else if (dialogo.open) {
      dialogo.close();
    }
  }, [abierto, cinematica?.id]);

  function solicitarCierre(motivo: MotivoCierreCinematica) {
    motivoCierreRef.current = motivo;
    const dialogo = refDialogo.current;
    if (dialogo?.open) {
      dialogo.close();
    } else if (!notificadoCierreRef.current) {
      notificadoCierreRef.current = true;
      onFinalizar(motivo);
    }
  }

  function manejarCierreNativo() {
    const dialogo = refDialogo.current;
    if (dialogo) {
      dialogo.returnValue = '';
    }
    if (!notificadoCierreRef.current) {
      notificadoCierreRef.current = true;
      onFinalizar(motivoCierreRef.current);
    }
  }

  return (
    <dialog
      ref={refDialogo}
      className="cinematica-dialog"
      aria-labelledby={idTitulo}
      onClose={manejarCierreNativo}
      {...({ closedby: 'closerequest' } as Record<string, string>)}
    >
      {cinematica ? (
        <EscenarioActivo
          key={cinematica.id}
          cinematica={cinematica}
          nombreJugador={nombreJugador}
          idTitulo={idTitulo}
          reducirMovimiento={reducirMovimiento}
          refBotonAuto={refBotonAuto}
          onSolicitarCierre={solicitarCierre}
        />
      ) : null}
    </dialog>
  );
}
