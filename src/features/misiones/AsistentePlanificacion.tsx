import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import personajesContenido from '../../content/personajes.json';
import {
  crearMisionesEnLote,
  registrarBienvenidaDiaria,
} from '../../db/operaciones';
import { obtenerSpritePersonaje } from '../../domain/dialogos';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import { interpolarNombreJugador } from '../../domain/interpolacionTexto';
import { calcularRecompensaMision } from '../../domain/recompensas';
import type { Dificultad } from '../../domain/tipos';
import { LIMITES_TEXTO } from '../../domain/validacion';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import { resolverCandidatosSprite } from '../../ui/contenedores/resolucionAssets';
import {
  agregarObjetivoBorrador,
  alternarPrioridadBorrador,
  type BorradorMisionPlanificacion,
  calcularResumenRecompensasLote,
  cambiarDificultadBorrador,
  eliminarObjetivoBorrador,
} from './logicaPlanificacion';

/** Propiedades del asistente de planificación guiada en 4 pasos. */
export interface PropiedadesAsistentePlanificacion {
  abierto: boolean;
  nombreJugador?: string;
  registrarBienvenidaAlConfirmar?: boolean;
  hoyISO?: string;
  onCerrar: () => void;
  onCompletado?: (cantidadCreadas: number) => void;
}

type NumeroPaso = 1 | 2 | 3 | 4;

interface DefinicionPaso {
  numero: NumeroPaso;
  tituloCorto: string;
  titulo: string;
  expresion: string;
  fraseGuia: string;
}

const PASOS_PLANIFICACION: readonly DefinicionPaso[] = [
  {
    numero: 1,
    tituloCorto: 'Objetivos',
    titulo: 'Objetivos del día',
    expresion: 'feliz',
    fraseGuia:
      '{{nombreJugador}}, anotemos qué querés avanzar hoy. No hace falta que sea perfecto: podés empezar con uno o dos pasos.',
  },
  {
    numero: 2,
    tituloCorto: 'Prioridad',
    titulo: 'Prioridad del día',
    expresion: 'concentrada',
    fraseGuia:
      '¿Cuáles son tus prioridades centrales, {{nombreJugador}}? Las marcadas como «Del día» otorgan recompensa ×1,5.',
  },
  {
    numero: 3,
    tituloCorto: 'Dificultad',
    titulo: 'Dificultad estimada',
    expresion: 'neutral',
    fraseGuia:
      'Elegí el esfuerzo aproximado de cada objetivo, {{nombreJugador}}. Así calculamos tu XP, monedas y vínculo.',
  },
  {
    numero: 4,
    tituloCorto: 'Confirmar',
    titulo: 'Confirmación del plan',
    expresion: 'orgullosa',
    fraseGuia:
      '¡Todo listo, {{nombreJugador}}! Revisá tu plan y, si te cierra, creamos las misiones juntas en un solo paso.',
  },
];

const OPCIONES_DIFICULTAD: readonly { valor: Dificultad; etiqueta: string }[] =
  [
    { valor: 'baja', etiqueta: 'Baja' },
    { valor: 'media', etiqueta: 'Media' },
    { valor: 'alta', etiqueta: 'Alta' },
  ];

const ETIQUETAS_DIFICULTAD: Record<Dificultad, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
};

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

interface PropiedadesRetratoGuia {
  nombre: string;
  sprite?: string;
  expresion: string;
}

function RetratoGuia({ nombre, sprite, expresion }: PropiedadesRetratoGuia) {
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
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie text-sm font-bold text-texto sm:h-14 sm:w-14">
      {rutaActual ? (
        <img
          src={rutaActual}
          alt={`${nombre} (${expresion})`}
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

interface PropiedadesContenidoAsistente {
  nombreJugador?: string;
  registrarBienvenidaAlConfirmar: boolean;
  hoyISO: string;
  onCerrar: () => void;
  onCompletado?: (cantidadCreadas: number) => void;
}

function ContenidoAsistentePlanificacion({
  nombreJugador,
  registrarBienvenidaAlConfirmar,
  hoyISO,
  onCerrar,
  onCompletado,
}: PropiedadesContenidoAsistente) {
  const reducirMovimiento = useReducedMotion();
  const { mostrarAviso } = useAvisos();

  const idInputObjetivo = useId();
  const idErrorObjetivo = useId();
  const idAyudaObjetivo = useId();
  const refInputObjetivo = useRef<HTMLInputElement>(null);
  const refEncabezadoPaso = useRef<HTMLHeadingElement>(null);
  const refContadorId = useRef(0);
  const refHaTransicionado = useRef(false);

  const [pasoActual, setPasoActual] = useState<NumeroPaso>(1);
  const [borradores, setBorradores] = useState<BorradorMisionPlanificacion[]>(
    [],
  );
  const [tituloEntrada, setTituloEntrada] = useState('');
  const [errorEntrada, setErrorEntrada] = useState<string | null>(null);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const defGuia = personajesContenido.find((pj) => pj.id === 'guia');
  const nombreGuia = defGuia?.nombre ?? 'Guía';
  const spriteGuia = obtenerSpritePersonaje('guia');

  const definicionPaso = PASOS_PLANIFICACION[pasoActual - 1];
  const fraseGuiaInterpolada = useMemo(
    () => interpolarNombreJugador(definicionPaso.fraseGuia, nombreJugador),
    [definicionPaso.fraseGuia, nombreJugador],
  );
  const resumenLote = useMemo(
    () => calcularResumenRecompensasLote(borradores),
    [borradores],
  );

  useEffect(() => {
    if (!refHaTransicionado.current) {
      refHaTransicionado.current = true;
      refInputObjetivo.current?.focus();
      return;
    }

    if (pasoActual === 1) {
      refInputObjetivo.current?.focus();
    } else {
      refEncabezadoPaso.current?.focus();
    }
  }, [pasoActual]);

  function generarIdLocal(): string {
    refContadorId.current += 1;
    return `plan-${refContadorId.current}`;
  }

  function manejarAgregarObjetivo(): boolean {
    const resultado = agregarObjetivoBorrador(
      borradores,
      tituloEntrada,
      generarIdLocal(),
    );
    if (!resultado.ok) {
      setErrorEntrada(resultado.error);
      refInputObjetivo.current?.focus();
      return false;
    }

    setBorradores(resultado.lista);
    setTituloEntrada('');
    setErrorEntrada(null);
    setErrorGuardado(null);
    refInputObjetivo.current?.focus();
    return true;
  }

  function manejarTeclaObjetivo(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key !== 'Enter') {
      return;
    }
    if (evento.nativeEvent.isComposing) {
      return;
    }
    evento.preventDefault();
    manejarAgregarObjetivo();
  }

  function manejarQuitarObjetivo(idLocal: string) {
    setBorradores((actual) => eliminarObjetivoBorrador(actual, idLocal));
    setErrorGuardado(null);
  }

  function irAPaso(destino: NumeroPaso) {
    if (destino > 1 && borradores.length === 0) {
      setErrorEntrada('Agregá al menos un objetivo para continuar.');
      refInputObjetivo.current?.focus();
      return;
    }
    setErrorEntrada(null);
    setErrorGuardado(null);
    setPasoActual(destino);
  }

  function manejarSiguiente() {
    if (pasoActual === 1) {
      if (borradores.length === 0 && tituloEntrada.trim().length > 0) {
        const agregado = manejarAgregarObjetivo();
        if (!agregado) {
          return;
        }
        setPasoActual(2);
        return;
      }
      if (borradores.length === 0) {
        setErrorEntrada('Agregá al menos un objetivo para continuar.');
        refInputObjetivo.current?.focus();
        return;
      }
      irAPaso(2);
      return;
    }

    if (pasoActual < 4) {
      irAPaso((pasoActual + 1) as NumeroPaso);
    }
  }

  function manejarAnterior() {
    if (pasoActual > 1) {
      irAPaso((pasoActual - 1) as NumeroPaso);
    }
  }

  async function manejarConfirmarCreacion() {
    if (guardando || borradores.length === 0) {
      return;
    }

    setGuardando(true);
    setErrorGuardado(null);
    try {
      const ids = await crearMisionesEnLote(
        borradores.map((item) => ({
          titulo: item.titulo,
          prioridad: item.prioridad,
          dificultad: item.dificultad,
          fecha: hoyISO,
        })),
      );

      if (registrarBienvenidaAlConfirmar) {
        await registrarBienvenidaDiaria(hoyISO);
      }

      const cantidad = ids.length;
      mostrarAviso({
        titulo:
          cantidad === 1 ? '1 misión creada' : `${cantidad} misiones creadas`,
        detalle: `Plan listo para hoy: +${resumenLote.xpTotal} XP y +${resumenLote.monedasTotal} monedas potenciales.`,
        tono: 'exito',
      });

      onCompletado?.(cantidad);
      onCerrar();
    } catch (error) {
      setErrorGuardado(
        error instanceof Error
          ? error.message
          : 'No se pudieron crear las misiones. Intentá nuevamente.',
      );
    } finally {
      setGuardando(false);
    }
  }

  const etiquetaBotonCrear =
    resumenLote.cantidad === 1
      ? 'Crear 1 misión'
      : `Crear ${resumenLote.cantidad} misiones`;

  const transicionPaso = reducirMovimiento
    ? { duration: 0 }
    : { duration: 0.16 };

  return (
    <div className="space-y-4">
      <nav aria-label="Progreso de planificación">
        <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {PASOS_PLANIFICACION.map((paso) => {
            const activo = paso.numero === pasoActual;
            const completado = paso.numero < pasoActual;
            const deshabilitado =
              guardando || (paso.numero > 1 && borradores.length === 0);

            return (
              <li key={paso.numero} className="min-w-0">
                <button
                  type="button"
                  disabled={deshabilitado}
                  aria-current={activo ? 'step' : undefined}
                  onClick={() => irAPaso(paso.numero)}
                  className={[
                    'flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
                    activo
                      ? 'border-acento bg-acento/15 text-texto'
                      : completado
                        ? 'border-restauracion/60 bg-superficie-alt text-texto hover:border-acento'
                        : 'border-borde bg-superficie-alt text-texto-secundario',
                    deshabilitado ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums',
                      activo
                        ? 'bg-acento text-acento-texto'
                        : completado
                          ? 'bg-restauracion text-acento-texto'
                          : 'bg-superficie text-texto-secundario',
                    ].join(' ')}
                    aria-hidden="true"
                  >
                    {completado ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      paso.numero
                    )}
                  </span>
                  <span className="truncate">{paso.tituloCorto}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex items-start gap-3 rounded-xl border border-borde bg-superficie-alt p-3.5">
        <RetratoGuia
          nombre={nombreGuia}
          sprite={spriteGuia}
          expresion={definicionPaso.expresion}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold text-texto">{nombreGuia}</p>
            <Insignia tono="neutro">Guía</Insignia>
          </div>
          <p className="text-sm leading-relaxed text-texto-secundario">
            {fraseGuiaInterpolada}
          </p>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pasoActual}
          initial={reducirMovimiento ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducirMovimiento ? { opacity: 1 } : { opacity: 0, y: -6 }}
          transition={transicionPaso}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              ref={refEncabezadoPaso}
              tabIndex={-1}
              className="text-base font-semibold text-texto outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-acento"
            >
              Paso {definicionPaso.numero}: {definicionPaso.titulo}
            </h3>
            <span className="text-xs font-medium tabular-nums text-texto-secundario">
              {borradores.length}{' '}
              {borradores.length === 1 ? 'objetivo' : 'objetivos'}
            </span>
          </div>

          {pasoActual === 1 ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={idInputObjetivo}
                    className="block text-sm font-medium text-texto"
                  >
                    Nuevo objetivo
                  </label>
                  <span className="text-xs tabular-nums text-texto-secundario">
                    {tituloEntrada.length} / {LIMITES_TEXTO.tituloMision}
                  </span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    ref={refInputObjetivo}
                    id={idInputObjetivo}
                    type="text"
                    value={tituloEntrada}
                    maxLength={LIMITES_TEXTO.tituloMision}
                    enterKeyHint={
                      tituloEntrada.trim().length > 0 ? 'next' : 'done'
                    }
                    placeholder="Ej. Leer capítulo 2 de apuntes"
                    onChange={(evento) => {
                      setTituloEntrada(evento.target.value);
                      if (errorEntrada) {
                        setErrorEntrada(null);
                      }
                    }}
                    onKeyDown={manejarTeclaObjetivo}
                    aria-invalid={errorEntrada ? true : undefined}
                    aria-describedby={
                      errorEntrada ? idErrorObjetivo : idAyudaObjetivo
                    }
                    className="min-h-11 flex-1 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-base text-texto placeholder:text-texto-secundario"
                  />
                  <button
                    type="button"
                    onClick={manejarAgregarObjetivo}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-acento bg-superficie-alt px-4 py-2 text-sm font-semibold text-texto hover:bg-acento/15"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Agregar
                  </button>
                </div>
                <p id={idAyudaObjetivo} className="text-xs text-texto-secundario">
                  Presioná Enter o «Agregar» para sumar cada objetivo a tu lista.
                </p>
                <MensajeErrorCampo id={idErrorObjetivo} mensaje={errorEntrada} />
              </div>

              {borradores.length === 0 ? (
                <p
                  role="status"
                  className="rounded-xl border border-dashed border-borde bg-superficie-alt p-4 text-center text-sm text-texto-secundario"
                >
                  Todavía no agregaste objetivos. Podés sumar todos los que quieras
                  y ajustarlos después sin penalización.
                </p>
              ) : (
                <ul className="space-y-2" aria-label="Objetivos agregados">
                  {borradores.map((item) => (
                    <li
                      key={item.idLocal}
                      className="flex items-center justify-between gap-3 rounded-xl border border-borde bg-superficie-alt px-3 py-2"
                    >
                      <span className="min-w-0 flex-1 text-sm font-medium text-texto break-words">
                        {item.titulo}
                      </span>
                      <button
                        type="button"
                        onClick={() => manejarQuitarObjetivo(item.idLocal)}
                        aria-label={`Quitar ${item.titulo}`}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3 text-sm font-medium text-texto-secundario hover:border-vinculo hover:text-texto"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Quitar</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {pasoActual === 2 ? (
            <div className="space-y-3">
              <p className="text-sm text-texto-secundario">
                Marcá las misiones clave de hoy. Las prioridades{' '}
                <strong className="font-semibold text-texto">Del día</strong>{' '}
                otorgan <span className="tabular-nums font-medium">×1,5</span> en
                XP y monedas.
              </p>
              <ul className="space-y-2">
                {borradores.map((item) => {
                  const esDelDia = item.prioridad === 'del_dia';
                  return (
                    <li key={item.idLocal}>
                      <label
                        className={[
                          'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                          esDelDia
                            ? 'border-acento bg-acento/10'
                            : 'border-borde bg-superficie-alt hover:border-acento/70',
                        ].join(' ')}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={esDelDia}
                            onChange={() =>
                              setBorradores((actual) =>
                                alternarPrioridadBorrador(actual, item.idLocal),
                              )
                            }
                            className="h-5 w-5 shrink-0 accent-acento"
                          />
                          <span className="min-w-0 text-sm font-medium text-texto break-words">
                            {item.titulo}
                          </span>
                        </span>
                        <Insignia tono={esDelDia ? 'acento' : 'neutro'}>
                          {esDelDia ? 'Del día (×1,5)' : 'Normal'}
                        </Insignia>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {pasoActual === 3 ? (
            <div className="space-y-4">
              <ul className="space-y-3">
                {borradores.map((item) => {
                  const recompensa = calcularRecompensaMision(
                    item.dificultad,
                    item.prioridad,
                  );

                  return (
                    <li
                      key={item.idLocal}
                      className="space-y-2.5 rounded-xl border border-borde bg-superficie-alt p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 text-sm font-semibold text-texto break-words">
                          {item.titulo}
                        </p>
                        <Insignia
                          tono={item.prioridad === 'del_dia' ? 'acento' : 'neutro'}
                        >
                          {item.prioridad === 'del_dia' ? 'Del día' : 'Normal'}
                        </Insignia>
                      </div>

                      <fieldset className="space-y-2">
                        <legend className="sr-only">
                          Dificultad para {item.titulo}
                        </legend>
                        <div className="grid grid-cols-3 gap-2">
                          {OPCIONES_DIFICULTAD.map((opcion) => (
                            <label
                              key={opcion.valor}
                              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-borde bg-superficie px-2 py-2 text-sm text-texto has-[:checked]:border-acento has-[:checked]:bg-acento/15 has-[:checked]:font-semibold"
                            >
                              <input
                                type="radio"
                                name={`dificultad-${item.idLocal}`}
                                value={opcion.valor}
                                checked={item.dificultad === opcion.valor}
                                onChange={() =>
                                  setBorradores((actual) =>
                                    cambiarDificultadBorrador(
                                      actual,
                                      item.idLocal,
                                      opcion.valor,
                                    ),
                                  )
                                }
                                className="h-4 w-4 accent-acento"
                              />
                              <span>{opcion.etiqueta}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-texto-secundario">
                        <span>Estimado:</span>
                        <IndicadorRecurso
                          tipo="xp"
                          etiqueta="XP"
                          valor={recompensa.xp}
                          prefijo="+"
                          compacto
                        />
                        <IndicadorRecurso
                          tipo="monedas"
                          etiqueta="monedas"
                          valor={recompensa.monedas}
                          prefijo="+"
                          compacto
                        />
                        <IndicadorRecurso
                          tipo="vinculo"
                          etiqueta="vínculo Guía"
                          valor={recompensa.puntosVinculoGuia}
                          prefijo="+"
                          compacto
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-acento/40 bg-superficie p-3.5">
                <span className="text-sm font-semibold text-texto">
                  Total estimado del lote
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <IndicadorRecurso
                    tipo="xp"
                    etiqueta="XP"
                    valor={resumenLote.xpTotal}
                    prefijo="+"
                    compacto
                  />
                  <IndicadorRecurso
                    tipo="monedas"
                    etiqueta="monedas"
                    valor={resumenLote.monedasTotal}
                    prefijo="+"
                    compacto
                  />
                  <IndicadorRecurso
                    tipo="vinculo"
                    etiqueta="vínculo Guía"
                    valor={resumenLote.vinculoGuiaTotal}
                    prefijo="+"
                    compacto
                  />
                </div>
              </div>
            </div>
          ) : null}

          {pasoActual === 4 ? (
            <div className="space-y-4">
              <ul className="space-y-2" aria-label="Resumen de misiones a crear">
                {borradores.map((item) => {
                  const recompensa = calcularRecompensaMision(
                    item.dificultad,
                    item.prioridad,
                  );

                  return (
                    <li
                      key={item.idLocal}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borde bg-superficie-alt p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-texto break-words">
                          {item.titulo}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Insignia
                            tono={
                              item.prioridad === 'del_dia' ? 'acento' : 'neutro'
                            }
                          >
                            {item.prioridad === 'del_dia'
                              ? 'Del día (×1,5)'
                              : 'Normal'}
                          </Insignia>
                          <Insignia tono="neutro">
                            Dificultad {ETIQUETAS_DIFICULTAD[item.dificultad]}
                          </Insignia>
                        </div>
                      </div>
                      <p className="shrink-0 text-xs font-medium tabular-nums text-texto-secundario">
                        +{recompensa.xp} XP · +{recompensa.monedas} monedas · +
                        {recompensa.puntosVinculoGuia} vínculo
                      </p>
                    </li>
                  );
                })}
              </ul>

              <div className="space-y-2 rounded-xl border border-acento/40 bg-superficie p-3.5">
                <p className="text-sm font-semibold text-texto">
                  Resumen total ({resumenLote.cantidad}{' '}
                  {resumenLote.cantidad === 1 ? 'misión' : 'misiones'})
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <IndicadorRecurso
                    tipo="xp"
                    etiqueta="XP"
                    valor={resumenLote.xpTotal}
                    prefijo="+"
                    compacto
                  />
                  <IndicadorRecurso
                    tipo="monedas"
                    etiqueta="monedas"
                    valor={resumenLote.monedasTotal}
                    prefijo="+"
                    compacto
                  />
                  <IndicadorRecurso
                    tipo="vinculo"
                    etiqueta="vínculo Guía"
                    valor={resumenLote.vinculoGuiaTotal}
                    prefijo="+"
                    compacto
                  />
                </div>
              </div>

              {errorGuardado ? (
                <p
                  role="alert"
                  className="rounded-lg border border-vinculo bg-vinculo/10 px-3 py-2 text-sm font-medium text-texto"
                >
                  {errorGuardado}
                </p>
              ) : null}
            </div>
          ) : null}
        </motion.div>
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borde pt-4">
        <div className="flex flex-wrap items-center gap-2">
          {pasoActual > 1 ? (
            <button
              type="button"
              disabled={guardando}
              onClick={manejarAnterior}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento disabled:opacity-60"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Anterior
            </button>
          ) : null}
          <button
            type="button"
            disabled={guardando}
            onClick={onCerrar}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie px-3.5 text-sm font-medium text-texto-secundario hover:border-acento hover:text-texto disabled:opacity-60"
          >
            Cancelar
          </button>
        </div>

        {pasoActual < 4 ? (
          <button
            type="button"
            onClick={manejarSiguiente}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90"
          >
            <span>Siguiente</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={guardando || borradores.length === 0}
            onClick={() => void manejarConfirmarCreacion()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{guardando ? 'Creando…' : etiquetaBotonCrear}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** Asistente guiado de planificación diaria en 4 pasos reversibles. */
export function AsistentePlanificacion({
  abierto,
  nombreJugador,
  registrarBienvenidaAlConfirmar = false,
  hoyISO,
  onCerrar,
  onCompletado,
}: PropiedadesAsistentePlanificacion) {
  const fechaObjetivo = hoyISO ?? obtenerFechaLocalISO();

  return (
    <DialogoModal
      abierto={abierto}
      titulo="Planificar con la Guía"
      descripcion="Armá tus objetivos de hoy paso a paso. Podés volver atrás o cancelar sin penalización."
      className="w-[min(94vw,42rem)]"
      cerrarAlClickFuera={false}
      onCerrar={onCerrar}
    >
      {abierto ? (
        <ContenidoAsistentePlanificacion
          nombreJugador={nombreJugador}
          registrarBienvenidaAlConfirmar={registrarBienvenidaAlConfirmar}
          hoyISO={fechaObjetivo}
          onCerrar={onCerrar}
          onCompletado={onCompletado}
        />
      ) : null}
    </DialogoModal>
  );
}
