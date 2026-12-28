import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Heart,
  Lock,
  Package,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import balance from '../../content/balance.json';
import campanaContenido from '../../content/campana.json';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import {
  calcularEstadisticasAventurero,
  obtenerAventurerosCombatientes,
  obtenerNivelesCampanaConEstado,
  simularCombateAutomatico,
  type NivelCampana,
  type NivelCampanaConEstado,
  type ResultadoCombate,
} from '../../domain/combate';
import type { Personaje } from '../../domain/tipos';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { resolverCandidatosSprite } from '../../ui/contenedores/resolucionAssets';
import { PanelCombate } from './PanelCombate';

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

function obtenerExpresionAventurero(pj: Personaje): string {
  if (pj.nivel >= 2) {
    return 'orgullosa';
  }
  if (pj.nivelVinculo >= 1) {
    return 'feliz';
  }
  return 'concentrada';
}

interface PropiedadesRetratoAventurero {
  nombre: string;
  sprite?: string;
  expresion: string;
}

function RetratoAventurero({
  nombre,
  sprite,
  expresion,
}: PropiedadesRetratoAventurero) {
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
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie text-sm font-bold text-texto">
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

function obtenerEstadoVisualNivel(nivel: NivelCampanaConEstado) {
  if (!nivel.desbloqueado) {
    return {
      etiqueta: 'Bloqueado',
      icono: Lock,
      tonoInsignia: 'neutro' as const,
      claseBorde: 'border-borde/80 opacity-80',
      claseNodo: 'border-borde bg-superficie-alt text-texto-secundario',
    };
  }
  if (nivel.superado) {
    return {
      etiqueta: 'Superado',
      icono: CheckCircle2,
      tonoInsignia: 'restauracion' as const,
      claseBorde: 'border-restauracion/50',
      claseNodo: 'border-restauracion bg-restauracion/15 text-restauracion',
    };
  }
  return {
    etiqueta: 'Disponible',
    icono: nivel.esJefeFinal ? Crown : Swords,
    tonoInsignia: 'acento' as const,
    claseBorde: nivel.esJefeFinal ? 'border-racha/70' : 'border-acento/60',
    claseNodo: nivel.esJefeFinal
      ? 'border-racha bg-racha/15 text-racha'
      : 'border-acento bg-acento/15 text-acento',
  };
}

interface CombateEnCurso {
  nivelId: string;
  partyIds: string[];
  resultado: ResultadoCombate;
  claveEjecucion: number;
}

/**
 * Vista de Campaña: mapa secuencial de niveles, selección de party sin temporizador
 * y reproducción del combate automático por turnos.
 */
export function VistaCampana() {
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const progresoCampana = useLiveQuery(() => db.progresoCampana.toArray());

  const [nivelSeleccionadoId, setNivelSeleccionadoId] = useState<string | null>(
    null,
  );
  const [seleccionManualIds, setSeleccionManualIds] = useState<string[] | null>(
    null,
  );
  const [combateActivo, setCombateActivo] = useState<CombateEnCurso | null>(
    null,
  );
  const [errorCombate, setErrorCombate] = useState<string | null>(null);

  const cargando = personajes === undefined || progresoCampana === undefined;
  const maxParty = balance.combate.maxParty;

  const niveles = useMemo(
    () =>
      obtenerNivelesCampanaConEstado(
        campanaContenido as NivelCampana[],
        progresoCampana ?? [],
      ),
    [progresoCampana],
  );

  const aventurerosCombatientes = useMemo(
    () => obtenerAventurerosCombatientes(personajes ?? []),
    [personajes],
  );

  const partyIdsSeleccionados = useMemo(() => {
    const idsDisponibles = new Set(aventurerosCombatientes.map((pj) => pj.id));
    const base =
      seleccionManualIds ?? aventurerosCombatientes.map((pj) => pj.id);
    return base.filter((id) => idsDisponibles.has(id)).slice(0, maxParty);
  }, [aventurerosCombatientes, seleccionManualIds, maxParty]);

  const nivelSeleccionado = useMemo(
    () => niveles.find((n) => n.id === nivelSeleccionadoId) ?? null,
    [niveles, nivelSeleccionadoId],
  );

  const nivelEnCombate = useMemo(
    () =>
      combateActivo
        ? (niveles.find((n) => n.id === combateActivo.nivelId) ?? null)
        : null,
    [niveles, combateActivo],
  );

  const nivelesSuperados = useMemo(
    () => niveles.filter((n) => n.superado).length,
    [niveles],
  );

  function manejarElegirNivel(nivel: NivelCampanaConEstado) {
    if (!nivel.desbloqueado) {
      return;
    }
    setErrorCombate(null);
    setCombateActivo(null);
    setSeleccionManualIds(null);
    setNivelSeleccionadoId(nivel.id);
  }

  function manejarAlternarAventurero(idPersonaje: string) {
    setErrorCombate(null);
    const yaSeleccionado = partyIdsSeleccionados.includes(idPersonaje);
    if (yaSeleccionado) {
      setSeleccionManualIds(
        partyIdsSeleccionados.filter((id) => id !== idPersonaje),
      );
      return;
    }
    if (partyIdsSeleccionados.length >= maxParty) {
      setErrorCombate(
        `Podés seleccionar como máximo ${maxParty} aventureros por combate.`,
      );
      return;
    }
    setSeleccionManualIds([...partyIdsSeleccionados, idPersonaje]);
  }

  function ejecutarCombate(nivel: NivelCampanaConEstado, partyIds: string[]) {
    setErrorCombate(null);
    const mapaPersonajes = new Map(
      aventurerosCombatientes.map((pj) => [pj.id, pj]),
    );
    const party = partyIds
      .map((id) => mapaPersonajes.get(id))
      .filter((pj): pj is Personaje => pj !== undefined);

    try {
      const resultado = simularCombateAutomatico(party, nivel);
      setCombateActivo((anterior) => ({
        nivelId: nivel.id,
        partyIds: party.map((pj) => pj.id),
        resultado,
        claveEjecucion: (anterior?.claveEjecucion ?? 0) + 1,
      }));
    } catch (error) {
      setErrorCombate(
        error instanceof Error
          ? error.message
          : 'No se pudo iniciar el combate.',
      );
    }
  }

  function manejarIniciarCombate() {
    if (!nivelSeleccionado) {
      return;
    }
    ejecutarCombate(nivelSeleccionado, partyIdsSeleccionados);
  }

  function manejarReintentarCombate() {
    if (!combateActivo || !nivelEnCombate) {
      return;
    }
    ejecutarCombate(nivelEnCombate, combateActivo.partyIds);
  }

  function manejarVolverAlMapa() {
    setErrorCombate(null);
    setCombateActivo(null);
    setNivelSeleccionadoId(null);
  }

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Campaña"
        descripcion="Avanzá por los niveles de la horda en combates automáticos por turnos. Cada primera victoria otorga monedas, materiales y vínculo."
        acciones={
          <a
            href="#/pueblo"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie px-4 py-2 text-sm font-semibold text-texto transition-colors hover:border-acento"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Volver al Pueblo
          </a>
        }
      />

      {cargando ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando campaña…
          </p>
        </Tarjeta>
      ) : combateActivo && nivelEnCombate ? (
        <PanelCombate
          key={combateActivo.claveEjecucion}
          nivel={nivelEnCombate}
          resultado={combateActivo.resultado}
          partyIds={combateActivo.partyIds}
          onReintentar={manejarReintentarCombate}
          onVolverAlMapa={manejarVolverAlMapa}
        />
      ) : nivelSeleccionado ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={manejarVolverAlMapa}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie px-4 text-sm font-semibold text-texto transition-colors hover:border-acento"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              Volver al mapa
            </button>
            <span className="text-xs font-medium text-texto-secundario">
              Selección de equipo sin temporizador
            </span>
          </div>

          <Tarjeta className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-texto">
                    Nivel {nivelSeleccionado.orden}: {nivelSeleccionado.nombre}
                  </h2>
                  {nivelSeleccionado.esJefeFinal ? (
                    <Insignia tono="vinculo" className="gap-1">
                      <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                      Jefe Final
                    </Insignia>
                  ) : null}
                  {nivelSeleccionado.superado ? (
                    <Insignia tono="restauracion">Superado</Insignia>
                  ) : null}
                </div>
                <p className="text-sm text-texto-secundario">
                  {nivelSeleccionado.descripcion}
                </p>
              </div>

              <Insignia tono="xp">
                Nivel recomendado: {nivelSeleccionado.nivelRecomendado}
              </Insignia>
            </div>

            {nivelSeleccionado.superado ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-racha/50 bg-superficie-alt p-3.5"
              >
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-racha"
                  aria-hidden="true"
                />
                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold text-texto">
                    Aviso: nivel ya superado
                  </p>
                  <p className="text-texto-secundario">
                    Ya obtuviste la recompensa de primera victoria en este
                    nivel. Repetirlo no entregará monedas, materiales, vínculo ni
                    XP.
                  </p>
                </div>
              </div>
            ) : null}
          </Tarjeta>

          <div className="grid gap-4 lg:grid-cols-2">
            <Tarjeta className="space-y-3">
              <h3 className="text-base font-semibold text-texto">
                Enemigos del encuentro
              </h3>
              <ul className="space-y-2.5">
                {nivelSeleccionado.enemigos.map((enemigo) => (
                  <li
                    key={enemigo.id}
                    className="rounded-xl border border-borde bg-superficie-alt p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-texto">
                        {enemigo.esJefe ? (
                          <Crown
                            className="h-4 w-4 text-racha"
                            aria-hidden="true"
                          />
                        ) : (
                          <Swords
                            className="h-4 w-4 text-racha"
                            aria-hidden="true"
                          />
                        )}
                        {enemigo.nombre}
                      </span>
                      {enemigo.esJefe ? (
                        <Insignia tono="vinculo">Jefe</Insignia>
                      ) : null}
                    </div>
                    <dl className="grid grid-cols-5 gap-1.5 text-center text-xs">
                      <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                        <dt className="text-[11px] text-texto-secundario">
                          HP
                        </dt>
                        <dd className="font-bold tabular-nums text-texto">
                          {enemigo.hp}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                        <dt className="text-[11px] text-texto-secundario">
                          ATK
                        </dt>
                        <dd className="font-bold tabular-nums text-texto">
                          {enemigo.atk}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                        <dt className="text-[11px] text-texto-secundario">
                          DEF
                        </dt>
                        <dd className="font-bold tabular-nums text-texto">
                          {enemigo.def}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                        <dt className="text-[11px] text-texto-secundario">
                          SPD
                        </dt>
                        <dd className="font-bold tabular-nums text-texto">
                          {enemigo.spd}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                        <dt className="text-[11px] text-texto-secundario">
                          Crit%
                        </dt>
                        <dd className="font-bold tabular-nums text-texto">
                          {enemigo.critPct}%
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            </Tarjeta>

            <Tarjeta className="space-y-3">
              <h3 className="text-base font-semibold text-texto">
                Recompensa de primera victoria
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                  <p className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                    <Coins
                      className="h-3.5 w-3.5 text-acento"
                      aria-hidden="true"
                    />
                    Monedas
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-texto">
                    +{nivelSeleccionado.recompensaPrimeraVictoria.monedas}
                  </p>
                </div>
                <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                  <p className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                    <Package
                      className="h-3.5 w-3.5 text-texto-secundario"
                      aria-hidden="true"
                    />
                    Materiales
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-texto">
                    +{nivelSeleccionado.recompensaPrimeraVictoria.materiales}
                  </p>
                </div>
                <div className="rounded-xl border border-borde bg-superficie-alt p-3">
                  <p className="inline-flex items-center gap-1 text-xs text-texto-secundario">
                    <Heart
                      className="h-3.5 w-3.5 text-vinculo"
                      aria-hidden="true"
                    />
                    Vínculo
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-texto">
                    +
                    {nivelSeleccionado.recompensaPrimeraVictoria.puntosVinculo}
                  </p>
                </div>
              </div>
              <p className="rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-xs text-texto-secundario">
                El combate en campaña <strong className="text-texto">no otorga XP</strong>
                . Los puntos de experiencia se ganan únicamente con misiones,
                expediciones y lectura en la Biblioteca.
              </p>
            </Tarjeta>
          </div>

          <Tarjeta className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="inline-flex items-center gap-2 text-base font-semibold text-texto">
                  <Users className="h-4 w-4 text-acento" aria-hidden="true" />
                  Seleccioná tu party de aventureros
                </h3>
                <p className="text-xs text-texto-secundario">
                  Solo participan personajes con rol de aventurero (máximo{' '}
                  {maxParty}).
                </p>
              </div>
              <Insignia tono="neutro" className="tabular-nums">
                {partyIdsSeleccionados.length} / {maxParty} seleccionados
              </Insignia>
            </div>

            {aventurerosCombatientes.length === 0 ? (
              <p className="text-sm text-texto-secundario">
                No hay aventureros disponibles para combatir en este momento.
              </p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {aventurerosCombatientes.map((pj) => {
                  const seleccionado = partyIdsSeleccionados.includes(pj.id);
                  const stats = calcularEstadisticasAventurero(pj);
                  const sprite = personajesContenido.find(
                    (def) => def.id === pj.id,
                  )?.sprite;

                  return (
                    <li key={pj.id}>
                      <button
                        type="button"
                        aria-pressed={seleccionado}
                        onClick={() => manejarAlternarAventurero(pj.id)}
                        className={[
                          'flex min-h-11 w-full flex-col gap-3 rounded-xl border p-3.5 text-left transition-colors',
                          seleccionado
                            ? 'border-acento bg-superficie-alt'
                            : 'border-borde bg-superficie hover:border-acento/70',
                        ].join(' ')}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <RetratoAventurero
                              nombre={pj.nombre}
                              sprite={sprite}
                              expresion={obtenerExpresionAventurero(pj)}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-texto">
                                {pj.nombre}
                              </p>
                              <p className="text-xs tabular-nums text-texto-secundario">
                                Nivel {pj.nivel} · Vínculo {pj.nivelVinculo}
                              </p>
                            </div>
                          </div>

                          <span
                            aria-hidden="true"
                            className={[
                              'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
                              seleccionado
                                ? 'border-acento bg-acento text-acento-texto'
                                : 'border-borde bg-superficie',
                            ].join(' ')}
                          >
                            {seleccionado ? <Check className="h-4 w-4" /> : null}
                          </span>
                        </div>

                        <dl className="grid grid-cols-5 gap-1.5 text-center text-xs">
                          <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                            <dt className="text-[11px] text-texto-secundario">
                              HP
                            </dt>
                            <dd className="font-bold tabular-nums text-texto">
                              {stats.hp}
                            </dd>
                          </div>
                          <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                            <dt className="text-[11px] text-texto-secundario">
                              ATK
                            </dt>
                            <dd className="font-bold tabular-nums text-texto">
                              {stats.atk}
                            </dd>
                          </div>
                          <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                            <dt className="text-[11px] text-texto-secundario">
                              DEF
                            </dt>
                            <dd className="font-bold tabular-nums text-texto">
                              {stats.def}
                            </dd>
                          </div>
                          <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                            <dt className="text-[11px] text-texto-secundario">
                              SPD
                            </dt>
                            <dd className="font-bold tabular-nums text-texto">
                              {stats.spd}
                            </dd>
                          </div>
                          <div className="rounded-lg border border-borde bg-superficie px-1.5 py-1">
                            <dt className="text-[11px] text-texto-secundario">
                              Crit%
                            </dt>
                            <dd className="font-bold tabular-nums text-texto">
                              {stats.critPct}%
                            </dd>
                          </div>
                        </dl>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {errorCombate ? (
              <p
                role="alert"
                className="text-sm font-medium text-racha"
              >
                {errorCombate}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs text-texto-secundario">
                <Shield className="h-4 w-4 text-xp" aria-hidden="true" />
                Combate automático por turnos ordenado por velocidad (SPD).
              </p>
              <button
                type="button"
                onClick={manejarIniciarCombate}
                disabled={partyIdsSeleccionados.length === 0}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-5 text-sm font-semibold text-acento-texto transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
                Iniciar combate
              </button>
            </div>
          </Tarjeta>
        </div>
      ) : (
        <div className="space-y-5">
          <Tarjeta className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-texto">
                Ruta de la campaña
              </h2>
              <p className="text-xs text-texto-secundario">
                Superá cada nivel en orden secuencial para desbloquear el
                trono del Señor Orco.
              </p>
            </div>
            <Insignia tono="acento" className="tabular-nums">
              {nivelesSuperados} / {niveles.length} niveles superados
            </Insignia>
          </Tarjeta>

          <ol className="space-y-0" aria-label="Mapa secuencial de niveles">
            {niveles.map((nivel, indice) => {
              const estadoVisual = obtenerEstadoVisualNivel(nivel);
              const IconoEstado = estadoVisual.icono;
              const esUltimo = indice === niveles.length - 1;

              return (
                <li key={nivel.id} className="relative flex gap-3 sm:gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      aria-hidden="true"
                      className={[
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 font-bold tabular-nums',
                        estadoVisual.claseNodo,
                      ].join(' ')}
                    >
                      <IconoEstado className="h-4 w-4" />
                    </span>
                    {!esUltimo ? (
                      <span
                        aria-hidden="true"
                        className={[
                          'my-1 w-0.5 flex-1',
                          nivel.superado ? 'bg-restauracion/60' : 'bg-borde',
                        ].join(' ')}
                      />
                    ) : null}
                  </div>

                  <div className={esUltimo ? 'min-w-0 flex-1' : 'min-w-0 flex-1 pb-4'}>
                    <Tarjeta className={estadoVisual.claseBorde}>
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wide text-texto-secundario tabular-nums">
                              Nivel {nivel.orden}
                            </span>
                            <Insignia tono={estadoVisual.tonoInsignia}>
                              {estadoVisual.etiqueta}
                            </Insignia>
                            {nivel.esJefeFinal ? (
                              <Insignia tono="vinculo" className="gap-1">
                                <Crown
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Jefe Final
                              </Insignia>
                            ) : null}
                            <Insignia tono="xp">
                              Nv. rec. {nivel.nivelRecomendado}
                            </Insignia>
                          </div>

                          <div>
                            <h3 className="text-lg font-bold text-texto">
                              {nivel.nombre}
                            </h3>
                            <p className="text-sm text-texto-secundario">
                              {nivel.descripcion}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-texto-secundario">
                            <span>
                              Enemigos:{' '}
                              <strong className="font-semibold text-texto">
                                {nivel.enemigos
                                  .map((e) => e.nombre)
                                  .join(', ')}
                              </strong>
                            </span>
                            {nivel.intentos > 0 ? (
                              <span className="tabular-nums">
                                Intentos: {nivel.intentos}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-texto-secundario">
                            <span className="inline-flex items-center gap-1">
                              <Coins
                                className="h-3.5 w-3.5 text-acento"
                                aria-hidden="true"
                              />
                              +{nivel.recompensaPrimeraVictoria.monedas}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Package
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              +{nivel.recompensaPrimeraVictoria.materiales}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Heart
                                className="h-3.5 w-3.5 text-vinculo"
                                aria-hidden="true"
                              />
                              +{nivel.recompensaPrimeraVictoria.puntosVinculo}{' '}
                              vínculo
                            </span>
                            {nivel.superado ? (
                              <span className="text-texto-secundario">
                                · Recompensa ya obtenida
                              </span>
                            ) : (
                              <span>· 1.ª victoria (sin XP)</span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {nivel.desbloqueado ? (
                            <button
                              type="button"
                              onClick={() => manejarElegirNivel(nivel)}
                              className={[
                                'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors sm:w-auto',
                                nivel.superado
                                  ? 'border border-borde bg-superficie-alt text-texto hover:border-acento'
                                  : 'bg-acento text-acento-texto hover:opacity-90',
                              ].join(' ')}
                            >
                              <Swords
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              {nivel.superado
                                ? 'Repetir nivel'
                                : 'Preparar combate'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              aria-label={`Nivel ${nivel.orden} bloqueado: superá el nivel anterior`}
                              className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 text-sm font-medium text-texto-secundario opacity-70 sm:w-auto"
                            >
                              <Lock
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              Bloqueado
                            </button>
                          )}
                        </div>
                      </div>
                    </Tarjeta>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
