import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Crown,
  FastForward,
  Heart,
  Package,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  registrarResultadoCombateCampana,
  type ResultadoRegistroCombateCampana,
} from '../../db/operaciones';
import type {
  CombatienteCombate,
  NivelCampanaConEstado,
  ResultadoCombate,
} from '../../domain/combate';
import { Insignia } from '../../ui/componentes/Insignia';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import { Tarjeta } from '../../ui/componentes/Tarjeta';

interface PropiedadesPanelCombate {
  nivel: NivelCampanaConEstado;
  resultado: ResultadoCombate;
  partyIds: string[];
  onReintentar: () => void;
  onVolverAlMapa: () => void;
}

interface PropiedadesTarjetaCombatiente {
  combatiente: CombatienteCombate;
  esUltimoAtacante: boolean;
  esUltimoObjetivo: boolean;
  reducirMovimiento: boolean;
}

function TarjetaCombatiente({
  combatiente,
  esUltimoAtacante,
  esUltimoObjetivo,
  reducirMovimiento,
}: PropiedadesTarjetaCombatiente) {
  const idBarra = useId();
  const activo = combatiente.hpActual > 0;
  const maxSeguro = Math.max(1, combatiente.hpMaximo);
  const porcentaje = (combatiente.hpActual / maxSeguro) * 100;
  const esAliado = combatiente.bando === 'aliado';

  return (
    <div
      className={[
        'rounded-xl border p-3 transition-colors',
        !activo
          ? 'border-borde/70 bg-superficie-alt/70 opacity-75'
          : esUltimoAtacante
            ? 'border-acento bg-superficie-alt'
            : esUltimoObjetivo
              ? 'border-racha bg-superficie-alt'
              : 'border-borde bg-superficie-alt/50',
      ].join(' ')}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {combatiente.esJefe ? (
            <Crown
              className="h-4 w-4 shrink-0 text-racha"
              aria-hidden="true"
            />
          ) : esAliado ? (
            <Shield
              className="h-4 w-4 shrink-0 text-xp"
              aria-hidden="true"
            />
          ) : (
            <Swords
              className="h-4 w-4 shrink-0 text-racha"
              aria-hidden="true"
            />
          )}
          <span className="truncate text-sm font-semibold text-texto">
            {combatiente.nombre}
          </span>
          {combatiente.esJefe ? (
            <Insignia tono="vinculo">Jefe</Insignia>
          ) : null}
        </div>

        <Insignia tono={activo ? (esAliado ? 'xp' : 'neutro') : 'neutro'}>
          {activo ? 'Activo' : 'Derrotado'}
        </Insignia>
      </div>

      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <label
            htmlFor={idBarra}
            className="font-medium text-texto-secundario"
          >
            Vida de {combatiente.nombre}
          </label>
          <span className="font-semibold tabular-nums text-texto">
            {combatiente.hpActual} / {combatiente.hpMaximo} HP
          </span>
        </div>

        <progress
          id={idBarra}
          value={combatiente.hpActual}
          max={maxSeguro}
          className="sr-only"
        />

        <div
          aria-hidden="true"
          className="h-2.5 w-full overflow-hidden rounded-full bg-pista"
        >
          <motion.div
            className={[
              'h-full rounded-full',
              !activo
                ? 'bg-texto-secundario/40'
                : esAliado
                  ? 'bg-restauracion'
                  : 'bg-racha',
            ].join(' ')}
            initial={false}
            animate={{ width: `${porcentaje}%` }}
            transition={
              reducirMovimiento
                ? { duration: 0 }
                : { duration: 0.25, ease: 'easeOut' }
            }
          />
        </div>
      </div>

      <p className="mt-2 text-[11px] tabular-nums text-texto-secundario">
        ATK {combatiente.atk} · DEF {combatiente.def} · SPD {combatiente.spd} ·
        Crit {combatiente.critPct}%
      </p>
    </div>
  );
}

/**
 * Panel de reproducción automática por turnos de un combate de campaña.
 * Muestra barras de vida accesibles, log en vivo y registra el cierre en Dexie una sola vez.
 */
export function PanelCombate({
  nivel,
  resultado,
  partyIds,
  onReintentar,
  onVolverAlMapa,
}: PropiedadesPanelCombate) {
  const { mostrarAviso } = useAvisos();
  const reducirMovimiento = Boolean(useReducedMotion());

  const [indiceEvento, setIndiceEvento] = useState(0);
  const [velocidad, setVelocidad] = useState<1 | 2>(1);
  const [intentoGuardado, setIntentoGuardado] = useState(0);
  const [registroGuardado, setRegistroGuardado] =
    useState<ResultadoRegistroCombateCampana | null>(null);
  const [errorPersistencia, setErrorPersistencia] = useState<string | null>(
    null,
  );

  const promesaRegistroRef =
    useRef<Promise<ResultadoRegistroCombateCampana> | null>(null);
  const avisoEmitidoRef = useRef(false);

  const totalEventos = resultado.eventos.length;
  const reproduccionCompleta = indiceEvento >= totalEventos;
  const guardandoResultado =
    reproduccionCompleta &&
    registroGuardado === null &&
    errorPersistencia === null;

  useEffect(() => {
    if (reproduccionCompleta) {
      return;
    }

    const demoraMs = velocidad === 2 ? 300 : 620;
    const idTemporizador = window.setTimeout(() => {
      setIndiceEvento((actual) => Math.min(totalEventos, actual + 1));
    }, demoraMs);

    return () => window.clearTimeout(idTemporizador);
  }, [reproduccionCompleta, indiceEvento, totalEventos, velocidad]);

  useEffect(() => {
    if (!reproduccionCompleta || registroGuardado !== null) {
      return;
    }

    let activo = true;

    if (!promesaRegistroRef.current) {
      promesaRegistroRef.current = registrarResultadoCombateCampana({
        nivelId: nivel.id,
        personajesIds: partyIds,
        victoria: resultado.victoria,
      });
    }

    promesaRegistroRef.current
      .then((res) => {
        if (!activo) {
          return;
        }
        setErrorPersistencia(null);
        setRegistroGuardado(res);

        if (!avisoEmitidoRef.current) {
          avisoEmitidoRef.current = true;
          if (resultado.victoria && res.primeraVictoria) {
            mostrarAviso({
              titulo: `¡Victoria en ${nivel.nombre}!`,
              detalle: `+${res.monedasGanadas} monedas, +${res.materialesGanados} materiales y +${res.puntosVinculoGanados} de vínculo (sin XP).`,
              tono: 'exito',
            });
          } else if (resultado.victoria) {
            mostrarAviso({
              titulo: 'Nivel superado nuevamente',
              detalle: `${nivel.nombre} ya había sido completado: sin recompensas adicionales.`,
              tono: 'info',
            });
          } else {
            mostrarAviso({
              titulo: `Derrota en ${nivel.nombre}`,
              detalle:
                'Podés reintentar el combate o fortalecer al equipo con misiones y expediciones.',
              tono: 'alerta',
            });
          }
        }
      })
      .catch((error: unknown) => {
        if (!activo) {
          return;
        }
        setErrorPersistencia(
          error instanceof Error
            ? error.message
            : 'No se pudo guardar el resultado del combate.',
        );
      });

    return () => {
      activo = false;
    };
  }, [
    reproduccionCompleta,
    registroGuardado,
    intentoGuardado,
    nivel.id,
    nivel.nombre,
    partyIds,
    resultado.victoria,
    mostrarAviso,
  ]);

  const eventosVisibles = useMemo(
    () => resultado.eventos.slice(0, indiceEvento),
    [resultado.eventos, indiceEvento],
  );

  const combatientesActuales = useMemo(() => {
    const mapa = new Map<string, CombatienteCombate>(
      resultado.combatientesIniciales.map((c) => [c.instanciaId, { ...c }]),
    );

    for (const evento of eventosVisibles) {
      const objetivo = mapa.get(evento.objetivoId);
      if (objetivo) {
        objetivo.hpActual = evento.hpObjetivoRestante;
      }
    }

    return Array.from(mapa.values());
  }, [resultado.combatientesIniciales, eventosVisibles]);

  const aliados = useMemo(
    () => combatientesActuales.filter((c) => c.bando === 'aliado'),
    [combatientesActuales],
  );
  const enemigos = useMemo(
    () => combatientesActuales.filter((c) => c.bando === 'enemigo'),
    [combatientesActuales],
  );

  const ultimoEvento =
    eventosVisibles.length > 0
      ? eventosVisibles[eventosVisibles.length - 1]
      : null;

  function manejarVerResultadoInmediato() {
    setIndiceEvento(totalEventos);
  }

  function manejarReintentarGuardado() {
    promesaRegistroRef.current = null;
    setErrorPersistencia(null);
    setIntentoGuardado((actual) => actual + 1);
  }

  return (
    <div className="space-y-6">
      <Tarjeta>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-texto">
                Nivel {nivel.orden}: {nivel.nombre}
              </h2>
              {nivel.esJefeFinal ? (
                <Insignia tono="vinculo">Jefe Final</Insignia>
              ) : null}
            </div>
            <p className="text-xs text-texto-secundario tabular-nums">
              {reproduccionCompleta
                ? `Combate finalizado en ${resultado.rondas} ${resultado.rondas === 1 ? 'ronda' : 'rondas'} (${resultado.turnosEjecutados} turnos)`
                : `Reproduciendo turno ${indiceEvento} de ${totalEventos}`}
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Controles de reproducción del combate"
          >
            <button
              type="button"
              onClick={() => setVelocidad(1)}
              aria-pressed={velocidad === 1}
              className={[
                'inline-flex min-h-11 items-center justify-center rounded-lg border px-3.5 text-sm font-semibold transition-colors',
                velocidad === 1
                  ? 'border-acento bg-acento text-acento-texto'
                  : 'border-borde bg-superficie-alt text-texto hover:border-acento',
              ].join(' ')}
            >
              1×
            </button>
            <button
              type="button"
              onClick={() => setVelocidad(2)}
              aria-pressed={velocidad === 2}
              className={[
                'inline-flex min-h-11 items-center justify-center rounded-lg border px-3.5 text-sm font-semibold transition-colors',
                velocidad === 2
                  ? 'border-acento bg-acento text-acento-texto'
                  : 'border-borde bg-superficie-alt text-texto hover:border-acento',
              ].join(' ')}
            >
              2×
            </button>
            <button
              type="button"
              onClick={manejarVerResultadoInmediato}
              disabled={reproduccionCompleta}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 text-sm font-semibold text-texto transition-colors hover:border-acento disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FastForward className="h-4 w-4 shrink-0" aria-hidden="true" />
              Ver resultado inmediato
            </button>
          </div>
        </div>
      </Tarjeta>

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-texto">Tu equipo</h3>
            <span className="text-xs font-medium tabular-nums text-texto-secundario">
              {aliados.filter((a) => a.hpActual > 0).length} / {aliados.length}{' '}
              activos
            </span>
          </div>
          <div className="space-y-2.5">
            {aliados.map((aliado) => (
              <TarjetaCombatiente
                key={aliado.instanciaId}
                combatiente={aliado}
                esUltimoAtacante={
                  !reproduccionCompleta &&
                  ultimoEvento?.atacanteId === aliado.instanciaId
                }
                esUltimoObjetivo={
                  !reproduccionCompleta &&
                  ultimoEvento?.objetivoId === aliado.instanciaId
                }
                reducirMovimiento={reducirMovimiento}
              />
            ))}
          </div>
        </Tarjeta>

        <Tarjeta className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-texto">Enemigos</h3>
            <span className="text-xs font-medium tabular-nums text-texto-secundario">
              {enemigos.filter((e) => e.hpActual > 0).length} /{' '}
              {enemigos.length} activos
            </span>
          </div>
          <div className="space-y-2.5">
            {enemigos.map((enemigo) => (
              <TarjetaCombatiente
                key={enemigo.instanciaId}
                combatiente={enemigo}
                esUltimoAtacante={
                  !reproduccionCompleta &&
                  ultimoEvento?.atacanteId === enemigo.instanciaId
                }
                esUltimoObjetivo={
                  !reproduccionCompleta &&
                  ultimoEvento?.objetivoId === enemigo.instanciaId
                }
                reducirMovimiento={reducirMovimiento}
              />
            ))}
          </div>
        </Tarjeta>
      </div>

      <Tarjeta className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-texto">
            Registro de combate
          </h3>
          <span className="text-xs tabular-nums text-texto-secundario">
            {eventosVisibles.length} / {totalEventos} acciones
          </span>
        </div>

        <ol
          role="log"
          aria-live="polite"
          aria-label="Registro cronológico de ataques"
          className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-borde bg-superficie-alt p-3 text-sm"
        >
          {eventosVisibles.length === 0 ? (
            <li className="text-xs text-texto-secundario">
              Preparando el primer turno del combate…
            </li>
          ) : (
            eventosVisibles.map((evento) => (
              <li
                key={evento.turno}
                className={[
                  'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2',
                  evento.objetivoDerrotado
                    ? 'border-racha/50 bg-superficie'
                    : evento.esCritico
                      ? 'border-acento/50 bg-superficie'
                      : 'border-borde/70 bg-superficie',
                ].join(' ')}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-texto-secundario tabular-nums">
                    Ronda {evento.ronda} · Turno {evento.turno}
                  </p>
                  <p className="text-sm text-texto">
                    <span className="font-semibold">
                      {evento.atacanteNombre}
                    </span>{' '}
                    ataca a{' '}
                    <span className="font-semibold">
                      {evento.objetivoNombre}
                    </span>{' '}
                    por{' '}
                    <span className="font-bold tabular-nums text-acento">
                      {evento.dano} de daño
                    </span>
                    .
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {evento.esCritico ? (
                    <Insignia tono="acento" className="gap-1">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      ¡Crítico!
                    </Insignia>
                  ) : null}
                  {evento.objetivoDerrotado ? (
                    <Insignia tono="vinculo" className="gap-1">
                      <Skull className="h-3 w-3" aria-hidden="true" />
                      ¡Baja!
                    </Insignia>
                  ) : (
                    <span className="text-xs tabular-nums text-texto-secundario">
                      {evento.hpObjetivoRestante}/{evento.hpObjetivoMaximo} HP
                    </span>
                  )}
                </div>
              </li>
            ))
          )}
        </ol>
      </Tarjeta>

      {reproduccionCompleta ? (
        <Tarjeta
          className={
            resultado.victoria
              ? 'space-y-4 border-restauracion/60'
              : 'space-y-4 border-racha/60'
          }
        >
          {guardandoResultado ? (
            <p className="text-sm text-texto-secundario" role="status">
              Registrando resultado del combate…
            </p>
          ) : null}

          {errorPersistencia !== null ? (
            <div
              role="alert"
              className="space-y-3 rounded-lg border border-racha/60 bg-superficie-alt p-3"
            >
              <p className="text-sm font-semibold text-texto">
                {errorPersistencia}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={manejarReintentarGuardado}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-acento px-4 text-sm font-semibold text-acento-texto hover:opacity-90"
                >
                  Reintentar guardado
                </button>
                <button
                  type="button"
                  onClick={onVolverAlMapa}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie px-4 text-sm font-semibold text-texto hover:border-acento"
                >
                  Volver al mapa
                </button>
              </div>
            </div>
          ) : null}

          {registroGuardado ? (
            resultado.victoria ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Trophy
                    className="mt-0.5 h-6 w-6 shrink-0 text-restauracion"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-texto">
                      {registroGuardado.primeraVictoria
                        ? '¡Victoria! Nivel superado por primera vez'
                        : '¡Victoria!'}
                    </h3>
                    <p className="text-sm text-texto-secundario">
                      Daño infligido por tu equipo:{' '}
                      <span className="font-semibold tabular-nums text-texto">
                        {resultado.resumenFinal.danoTotalAliados}
                      </span>{' '}
                      ({resultado.resumenFinal.criticosAliados} críticos).
                    </p>
                  </div>
                </div>

                {registroGuardado.primeraVictoria ? (
                  <div className="space-y-3 rounded-xl border border-restauracion/40 bg-superficie-alt p-4">
                    <p className="text-sm font-semibold text-texto">
                      Recompensas acreditadas de primera victoria
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3 py-1.5 text-sm font-semibold tabular-nums text-texto">
                        <Coins
                          className="h-4 w-4 text-acento"
                          aria-hidden="true"
                        />
                        +{registroGuardado.monedasGanadas} monedas
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3 py-1.5 text-sm font-semibold tabular-nums text-texto">
                        <Package
                          className="h-4 w-4 text-texto-secundario"
                          aria-hidden="true"
                        />
                        +{registroGuardado.materialesGanados} materiales
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3 py-1.5 text-sm font-semibold tabular-nums text-texto">
                        <Heart
                          className="h-4 w-4 text-vinculo"
                          aria-hidden="true"
                        />
                        +{registroGuardado.puntosVinculoGanados} puntos de
                        vínculo
                      </span>
                    </div>

                    {registroGuardado.subidasVinculo.length > 0 ? (
                      <ul className="space-y-1 text-xs text-texto">
                        {registroGuardado.subidasVinculo.map((subida) => (
                          <li
                            key={subida.id}
                            className="inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-vinculo"
                              aria-hidden="true"
                            />
                            {subida.nombre} subió al nivel de vínculo{' '}
                            {subida.nivelNuevo}.
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    <p className="text-xs text-texto-secundario">
                      Recordatorio: los combates de campaña no otorgan XP. Para
                      subir de nivel a tus aventureros, completá misiones,
                      expediciones y sesiones de lectura.
                    </p>
                  </div>
                ) : (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-borde bg-superficie-alt p-4"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0 text-racha"
                      aria-hidden="true"
                    />
                    <p className="text-sm text-texto">
                      Repetición completada sin recompensas: este nivel ya fue
                      superado anteriormente y no entrega monedas, materiales,
                      vínculo ni XP adicionales.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onVolverAlMapa}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-acento px-4 text-sm font-semibold text-acento-texto hover:opacity-90"
                  >
                    Volver al mapa
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Skull
                    className="mt-0.5 h-6 w-6 shrink-0 text-racha"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-texto">
                      Derrota en combate
                    </h3>
                    <p className="text-sm text-texto-secundario">
                      {resultado.motivoFin === 'limite_turnos'
                        ? 'El combate superó el límite de turnos antes de derrotar a todos los enemigos.'
                        : 'Tu equipo cayó antes de derrotar a todos los enemigos.'}{' '}
                      Podés volver a intentarlo o entrenar en misiones y
                      expediciones para subir de nivel (el combate no otorga XP).
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onReintentar}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-4 text-sm font-semibold text-acento-texto hover:opacity-90"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Reintentar
                  </button>
                  <button
                    type="button"
                    onClick={onVolverAlMapa}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 text-sm font-semibold text-texto hover:border-acento"
                  >
                    Volver al mapa
                  </button>
                </div>
              </div>
            )
          ) : null}
        </Tarjeta>
      ) : null}
    </div>
  );
}
