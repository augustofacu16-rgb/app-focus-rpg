import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Flag,
  Play,
  Timer,
  Users,
} from 'lucide-react';
import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import balance from '../../content/balance.json';
import { db } from '../../db/baseDatos';
import {
  completarMisionSinTemporizador,
  finalizarExpedicion,
  iniciarExpedicion,
  type ResultadoCompletarMision,
  type ResultadoFinalizarExpedicion,
} from '../../db/operaciones';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import { calcularRachaFlexible } from '../../domain/rachas';
import { calcularRecompensaExpedicion } from '../../domain/recompensas';
import type { Expedicion } from '../../domain/tipos';
import {
  LIMITES_TEXTO,
  validarNumeroCampo,
  validarTextoCampo,
} from '../../domain/validacion';
import { AnilloTemporizador } from '../../ui/componentes/AnilloTemporizador.tsx';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import {
  calcularMinutosPreviosHoy,
  calcularTiemposExpedicion,
  extraerMisionIdDesdeHash,
  formatearDuracion,
  formatearFechaHoraLocal,
  notificarExpedicionLista,
  obtenerEstadoPermisoNotificacion,
  recolectarFechasActivasExpedicion,
  useRelojReal,
  type EstadoPermisoNotificacion,
} from './relojExpedicion';

interface ResumenCierreExpedicion {
  expedicionId: number;
  actividad: string;
  misionId?: number;
  resultado: ResultadoFinalizarExpedicion;
}

const ETIQUETAS_PERMISO: Record<EstadoPermisoNotificacion, string> = {
  no_disponible: 'no disponibles',
  sin_configurar: 'sin configurar',
  permitidas: 'permitidas',
  denegadas: 'denegadas',
};

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero/a',
  bibliotecaria: 'Bibliotecaria',
};

const DURACIONES_SUGERIDAS = balance.expedicion.duracionesSugeridasMin;
const MAX_PARTICIPANTES = balance.expedicion.maxAventurerosPorExpedicion;
const TOPE_DIARIO_MIN = balance.expedicion.topeMinutosDiariosRecompensaPlena;
const MIN_RECOMPENSA_MIN = balance.expedicion.minutosMinimosParaRecompensa;

/** Vista principal del motor de expediciones cronometradas con reloj real. */
export function VistaExpedicion() {
  const { mostrarAviso } = useAvisos();
  const idCampoMision = useId();
  const idCampoActividad = useId();
  const idErrorActividad = useId();
  const idCampoDuracion = useId();
  const idErrorDuracion = useId();
  const idErrorParticipantes = useId();

  const expediciones = useLiveQuery(() => db.expediciones.toArray());
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const misiones = useLiveQuery(() => db.misiones.toArray());
  const registrosLectura = useLiveQuery(() => db.registrosLectura.toArray());

  const [misionIdHash, setMisionIdHash] = useState<number | null>(() =>
    extraerMisionIdDesdeHash(window.location.hash),
  );
  const cierreEnCursoRef = useRef<Set<number>>(new Set());
  const notificadasRef = useRef<Set<number>>(new Set());

  const [misionIdManual, setMisionIdManual] = useState<number | '' | null>(null);
  const [actividadManual, setActividadManual] = useState<string | null>(null);
  const [duracionMin, setDuracionMin] = useState<number>(
    DURACIONES_SUGERIDAS.includes(25) ? 25 : DURACIONES_SUGERIDAS[0],
  );
  const [duracionTexto, setDuracionTexto] = useState<string>(
    String(DURACIONES_SUGERIDAS.includes(25) ? 25 : DURACIONES_SUGERIDAS[0]),
  );
  const [participantesManual, setParticipantesManual] = useState<string[] | null>(
    null,
  );

  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [errorActividad, setErrorActividad] = useState<string | null>(null);
  const [errorDuracion, setErrorDuracion] = useState<string | null>(null);
  const [errorParticipantes, setErrorParticipantes] = useState<string | null>(
    null,
  );
  const [avisoEstado, setAvisoEstado] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [dialogoInterrumpirAbierto, setDialogoInterrumpirAbierto] = useState(false);
  const [interrumpiendo, setInterrumpiendo] = useState(false);
  const [resumenCierre, setResumenCierre] = useState<ResumenCierreExpedicion | null>(
    null,
  );
  const [resultadoMision, setResultadoMision] =
    useState<ResultadoCompletarMision | null>(null);
  const [completandoMision, setCompletandoMision] = useState(false);
  const [estadoPermiso, setEstadoPermiso] = useState<EstadoPermisoNotificacion>(() =>
    obtenerEstadoPermisoNotificacion(),
  );

  const expedicionActiva = useMemo<Expedicion | undefined>(
    () => expediciones?.find((exp) => exp.estado === 'activa'),
    [expediciones],
  );

  const ahoraMs = useRelojReal(Boolean(expedicionActiva));
  const fechaHoyISO = obtenerFechaLocalISO(new Date(ahoraMs));

  const misionesPendientes = useMemo(
    () =>
      (misiones ?? [])
        .filter((mision) => mision.estado === 'pendiente')
        .toSorted((a, b) => a.fecha.localeCompare(b.fecha) || (b.id ?? 0) - (a.id ?? 0)),
    [misiones],
  );

  const mapaMisiones = useMemo(() => {
    const mapa = new Map<number, (NonNullable<typeof misiones>)[number]>();
    for (const mision of misiones ?? []) {
      if (mision.id !== undefined) {
        mapa.set(mision.id, mision);
      }
    }
    return mapa;
  }, [misiones]);

  const mapaPersonajes = useMemo(() => {
    const mapa = new Map<string, (NonNullable<typeof personajes>)[number]>();
    for (const pj of personajes ?? []) {
      mapa.set(pj.id, pj);
    }
    return mapa;
  }, [personajes]);

  const minutosPreviosHoy = useMemo(
    () =>
      calcularMinutosPreviosHoy(
        expediciones ?? [],
        fechaHoyISO,
        expedicionActiva?.id,
      ),
    [expediciones, fechaHoyISO, expedicionActiva?.id],
  );

  const rachaActual = useMemo(() => {
    const fechas = recolectarFechasActivasExpedicion(
      misiones ?? [],
      expediciones ?? [],
      registrosLectura ?? [],
    );
    return calcularRachaFlexible(fechas, fechaHoyISO);
  }, [misiones, expediciones, registrosLectura, fechaHoyISO]);

  // Escuchar cambios en el hash para preseleccionar ?misionId=.
  useEffect(() => {
    const manejarCambioHash = () => {
      const siguienteId = extraerMisionIdDesdeHash(window.location.hash);
      setMisionIdHash(siguienteId);
      if (siguienteId !== null) {
        setMisionIdManual(null);
        setActividadManual(null);
      }
    };
    window.addEventListener('hashchange', manejarCambioHash);
    return () => window.removeEventListener('hashchange', manejarCambioHash);
  }, []);

  const misionPreseleccionada = useMemo(() => {
    if (misionIdHash === null || !misiones) {
      return undefined;
    }
    return misiones.find(
      (item) => item.id === misionIdHash && item.estado === 'pendiente',
    );
  }, [misionIdHash, misiones]);

  const misionIdSeleccionada: number | '' =
    misionIdManual !== null
      ? misionIdManual
      : misionPreseleccionada?.id !== undefined
        ? misionPreseleccionada.id
        : '';

  const actividad: string =
    actividadManual !== null
      ? actividadManual
      : misionPreseleccionada?.titulo ?? '';

  const participantesIds = useMemo<string[]>(() => {
    if (participantesManual !== null) {
      return participantesManual;
    }
    if (!personajes || personajes.length === 0) {
      return [];
    }
    const aventurera = personajes.find((pj) => pj.id === 'aventurera');
    return [aventurera ? aventurera.id : personajes[0].id];
  }, [participantesManual, personajes]);

  // Cierre automático e idempotente cuando el reloj real alcanza la duración planificada.
  const tiemposActiva = expedicionActiva
    ? calcularTiemposExpedicion(
        expedicionActiva.iniciadaEn,
        expedicionActiva.duracionPlanificadaMs,
        ahoraMs,
      )
    : null;

  useEffect(() => {
    if (!expedicionActiva || expedicionActiva.id === undefined || !tiemposActiva?.finalizada) {
      return;
    }

    const idExpedicion = expedicionActiva.id;
    if (cierreEnCursoRef.current.has(idExpedicion)) {
      return;
    }
    cierreEnCursoRef.current.add(idExpedicion);

    const actividadCerrada = expedicionActiva.actividad;
    const misionVinculadaId = expedicionActiva.misionId;

    void (async () => {
      try {
        const resultado = await finalizarExpedicion(idExpedicion, {
          interrumpida: false,
        });
        setDialogoInterrumpirAbierto(false);
        setResultadoMision(null);
        setResumenCierre({
          expedicionId: idExpedicion,
          actividad: actividadCerrada,
          misionId: misionVinculadaId,
          resultado,
        });

        if (!resultado.yaFinalizada) {
          if (!notificadasRef.current.has(idExpedicion)) {
            notificadasRef.current.add(idExpedicion);
            notificarExpedicionLista(actividadCerrada, idExpedicion);
          }

          const partesDetalle = [
            `+${resultado.xpGanada} XP`,
            `+${resultado.monedasGanadas} monedas`,
          ];
          if (resultado.materialesGanados > 0) {
            partesDetalle.push(`+${resultado.materialesGanados} materiales`);
          }
          if (resultado.puntosVinculoGanados > 0) {
            partesDetalle.push(`+${resultado.puntosVinculoGanados} vínculo`);
          }
          if (resultado.aplicoTopeDiario) {
            partesDetalle.push(
              `Tope saludable diario aplicado (${TOPE_DIARIO_MIN} min)`,
            );
          }

          mostrarAviso({
            titulo: `Expedición completada: ${actividadCerrada}`,
            detalle: partesDetalle.join(' · '),
            tono: 'exito',
          });

          if (resultado.subidasNivel.length > 0) {
            mostrarAviso({
              titulo: '¡Subida de nivel!',
              detalle: resultado.subidasNivel
                .map((subida) => `${subida.nombre} (Nv. ${subida.nivelNuevo})`)
                .join(', '),
              tono: 'xp',
            });
          }

          if (resultado.subidasVinculo.length > 0) {
            mostrarAviso({
              titulo: '¡Vínculo fortalecido!',
              detalle: resultado.subidasVinculo
                .map(
                  (subida) =>
                    `${subida.nombre} (Vínculo ${subida.nivelNuevo})`,
                )
                .join(', '),
              tono: 'vinculo',
            });
          }
        }
        setAvisoEstado(`¡Expedición "${actividadCerrada}" completada!`);
      } catch (error) {
        cierreEnCursoRef.current.delete(idExpedicion);
        setErrorFormulario(
          error instanceof Error
            ? error.message
            : 'No se pudo finalizar automáticamente la expedición.',
        );
      }
    })();
  }, [expedicionActiva, tiemposActiva?.finalizada, mostrarAviso]);

  const vistaPreviaRecompensa = useMemo(() => {
    const minutosSeguros = Number.isFinite(duracionMin) && duracionMin >= 1 ? duracionMin : 0;
    return calcularRecompensaExpedicion({
      duracionPlanificadaMs: minutosSeguros * 60_000,
      duracionRealMs: minutosSeguros * 60_000,
      interrumpida: false,
      minutosPreviosHoy,
      bonificacionRachaPorcentaje: rachaActual.bonificacionPorcentaje,
    });
  }, [duracionMin, minutosPreviosHoy, rachaActual.bonificacionPorcentaje]);

  const estimacionInterrupcion = useMemo(() => {
    if (!expedicionActiva || !tiemposActiva) {
      return null;
    }
    return calcularRecompensaExpedicion({
      duracionPlanificadaMs: expedicionActiva.duracionPlanificadaMs,
      duracionRealMs: tiemposActiva.transcurridoMs,
      interrumpida: true,
      minutosPreviosHoy,
      bonificacionRachaPorcentaje: rachaActual.bonificacionPorcentaje,
    });
  }, [
    expedicionActiva,
    tiemposActiva,
    minutosPreviosHoy,
    rachaActual.bonificacionPorcentaje,
  ]);

  const ultimasExpediciones = useMemo(
    () =>
      (expediciones ?? [])
        .filter((exp) => exp.estado !== 'activa')
        .toSorted(
          (a, b) =>
            (b.finalizadaEn ?? b.iniciadaEn) - (a.finalizadaEn ?? a.iniciadaEn),
        )
        .slice(0, 5),
    [expediciones],
  );

  const cupoPlenoRestanteMin = Math.max(0, Math.round(TOPE_DIARIO_MIN - minutosPreviosHoy));
  const acercaAlTope =
    minutosPreviosHoy >= TOPE_DIARIO_MIN ||
    minutosPreviosHoy + (Number.isFinite(duracionMin) ? duracionMin : 0) >=
      TOPE_DIARIO_MIN * 0.8;

  const misionResumen =
    resumenCierre?.misionId !== undefined
      ? mapaMisiones.get(resumenCierre.misionId)
      : undefined;

  function manejarCambioMision(valor: string) {
    if (valor === '') {
      const misionPrevia =
        misionIdSeleccionada !== ''
          ? mapaMisiones.get(misionIdSeleccionada)
          : undefined;
      setMisionIdManual('');
      if (misionPrevia && actividad.trim() === misionPrevia.titulo.trim()) {
        setActividadManual('');
      }
      return;
    }
    const id = Number(valor);
    if (!Number.isInteger(id)) {
      return;
    }
    setMisionIdManual(id);
    const mision = mapaMisiones.get(id);
    if (mision) {
      setActividadManual(mision.titulo);
      setErrorActividad(null);
    }
  }

  function manejarSeleccionRapidaDuracion(minutos: number) {
    setDuracionMin(minutos);
    setDuracionTexto(String(minutos));
    setErrorDuracion(null);
    setErrorFormulario(null);
  }

  function manejarCambioDuracionTexto(valor: string) {
    setErrorFormulario(null);
    if (valor === '') {
      setDuracionTexto('');
      setDuracionMin(0);
      const resVacio = validarNumeroCampo('', {
        min: 1,
        max: 720,
        entero: true,
        etiqueta: 'duración en minutos',
      });
      setErrorDuracion(resVacio.error ?? null);
      return;
    }

    const validacion = validarNumeroCampo(valor, {
      min: 1,
      max: 720,
      entero: true,
      etiqueta: 'duración en minutos',
    });

    if (!/^\d+$/.test(valor)) {
      setErrorDuracion(
        validacion.error ??
          'No se permiten números negativos ni decimales en duración en minutos.',
      );
      return;
    }

    if (!validacion.ok) {
      if (Number(valor) > 720) {
        setErrorDuracion(
          validacion.error ??
            'El valor de duración en minutos no puede superar 720.',
        );
        return;
      }
      setDuracionTexto(valor);
      setDuracionMin(0);
      setErrorDuracion(validacion.error ?? null);
      return;
    }

    setDuracionTexto(valor);
    setDuracionMin(validacion.numero ?? 0);
    setErrorDuracion(null);
  }

  function manejarToggleParticipante(idPersonaje: string) {
    setErrorFormulario(null);
    setErrorParticipantes(null);
    const base = participantesManual ?? participantesIds;
    if (base.includes(idPersonaje)) {
      setParticipantesManual(base.filter((id) => id !== idPersonaje));
      return;
    }
    if (base.length >= MAX_PARTICIPANTES) {
      const mensaje = `Podés elegir hasta ${MAX_PARTICIPANTES} personajes por expedición.`;
      setErrorParticipantes(mensaje);
      mostrarAviso({
        titulo: 'Límite de participantes',
        detalle: mensaje,
        tono: 'alerta',
      });
      return;
    }
    setParticipantesManual([...base, idPersonaje]);
  }

  async function manejarSolicitarNotificaciones() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setEstadoPermiso('no_disponible');
      return;
    }
    try {
      await Notification.requestPermission();
      const actualizado = obtenerEstadoPermisoNotificacion();
      setEstadoPermiso(actualizado);
      setAvisoEstado(
        actualizado === 'permitidas'
          ? 'Notificaciones activadas: te avisaremos cuando termine tu expedición.'
          : actualMensajePermiso(actualizado),
      );
    } catch {
      setAvisoEstado('No se pudo actualizar el permiso de notificaciones.');
    }
  }

  function actualMensajePermiso(estado: EstadoPermisoNotificacion): string {
    if (estado === 'denegadas') {
      return 'Las notificaciones quedaron denegadas. Podés cambiarlo desde la configuración del navegador.';
    }
    if (estado === 'no_disponible') {
      return 'Tu navegador no admite notificaciones Web.';
    }
    return 'Las notificaciones quedaron sin configurar.';
  }

  async function manejarIniciar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorFormulario(null);
    setErrorActividad(null);
    setErrorDuracion(null);
    setErrorParticipantes(null);
    setAvisoEstado(null);

    const validacionActividad = validarTextoCampo(actividad, {
      max: LIMITES_TEXTO.actividadExpedicion,
      etiqueta: 'actividad',
      requerido: true,
    });
    const validacionDuracion = validarNumeroCampo(duracionTexto, {
      min: 1,
      max: 720,
      entero: true,
      etiqueta: 'duración en minutos',
    });
    const participantesInvalidos =
      participantesIds.length < 1 ||
      participantesIds.length > MAX_PARTICIPANTES;

    if (!validacionActividad.ok) {
      setErrorActividad(
        validacionActividad.error ??
          'Indicá qué actividad vas a enfocar en esta expedición.',
      );
    }
    if (!validacionDuracion.ok) {
      setErrorDuracion(
        validacionDuracion.error ??
          'La duración debe ser un entero entre 1 y 720 minutos.',
      );
    }
    if (participantesInvalidos) {
      setErrorParticipantes(
        `Seleccioná entre 1 y ${MAX_PARTICIPANTES} personajes para la expedición.`,
      );
    }
    if (
      !validacionActividad.ok ||
      !validacionDuracion.ok ||
      validacionDuracion.numero === undefined ||
      participantesInvalidos
    ) {
      return;
    }

    const actividadLimpia = validacionActividad.valorLimpio;
    const duracionValidada = validacionDuracion.numero;

    setEnviando(true);
    try {
      await iniciarExpedicion({
        actividad: actividadLimpia,
        misionId: misionIdSeleccionada === '' ? undefined : misionIdSeleccionada,
        personajesIds: participantesIds,
        duracionPlanificadaMin: duracionValidada,
      });
      setResumenCierre(null);
      setResultadoMision(null);
      setMisionIdManual('');
      setActividadManual('');
      setAvisoEstado(
        `Expedición iniciada: "${actividadLimpia}" (${duracionValidada} min).`,
      );
      mostrarAviso({
        titulo: 'Expedición iniciada',
        detalle: `"${actividadLimpia}" (${duracionValidada} min).`,
        tono: 'info',
      });
    } catch (error) {
      setErrorFormulario(
        error instanceof Error
          ? error.message
          : 'No se pudo iniciar la expedición.',
      );
    } finally {
      setEnviando(false);
    }
  }

  async function manejarConfirmarInterrupcion() {
    if (!expedicionActiva || expedicionActiva.id === undefined) {
      return;
    }

    const idExpedicion = expedicionActiva.id;
    setInterrumpiendo(true);
    setErrorFormulario(null);
    cierreEnCursoRef.current.add(idExpedicion);

    try {
      const resultado = await finalizarExpedicion(idExpedicion, {
        interrumpida: true,
      });
      setDialogoInterrumpirAbierto(false);
      setResultadoMision(null);
      setResumenCierre({
        expedicionId: idExpedicion,
        actividad: expedicionActiva.actividad,
        misionId: expedicionActiva.misionId,
        resultado,
      });
      const mensajeCierre =
        resultado.xpGanada > 0
          ? 'Expedición interrumpida con recompensa proporcional acreditada.'
          : 'Expedición cerrada sin penalizaciones.';
      setAvisoEstado(mensajeCierre);
      if (resultado.xpGanada > 0) {
        const detalleProporcional = [
          `+${resultado.xpGanada} XP`,
          `+${resultado.monedasGanadas} monedas`,
        ];
        if (resultado.materialesGanados > 0) {
          detalleProporcional.push(`+${resultado.materialesGanados} materiales`);
        }
        if (resultado.puntosVinculoGanados > 0) {
          detalleProporcional.push(`+${resultado.puntosVinculoGanados} vínculo`);
        }
        if (resultado.aplicoTopeDiario) {
          detalleProporcional.push(
            `Tope saludable diario aplicado (${TOPE_DIARIO_MIN} min)`,
          );
        }
        mostrarAviso({
          titulo: 'Expedición interrumpida (recompensa proporcional)',
          detalle: detalleProporcional.join(' · '),
          tono: 'info',
        });
      } else {
        mostrarAviso({
          titulo: 'Expedición cerrada sin penalizaciones',
          detalle: `No se alcanzó el mínimo de ${MIN_RECOMPENSA_MIN} min para recompensas.`,
          tono: 'info',
        });
      }
    } catch (error) {
      cierreEnCursoRef.current.delete(idExpedicion);
      setErrorFormulario(
        error instanceof Error
          ? error.message
          : 'No se pudo interrumpir la expedición.',
      );
    } finally {
      setInterrumpiendo(false);
    }
  }

  async function manejarCompletarMisionVinculada() {
    if (resumenCierre?.misionId === undefined) {
      return;
    }
    setCompletandoMision(true);
    setErrorFormulario(null);
    try {
      const resultado = await completarMisionSinTemporizador(resumenCierre.misionId);
      setResultadoMision(resultado);
      setAvisoEstado(
        resultado.yaCompletada
          ? 'La misión vinculada ya figuraba como completada.'
          : `Misión completada: +${resultado.xpGanada} XP, +${resultado.monedasGanadas} monedas y +${resultado.puntosVinculoGuia} vínculo con la Guía.`,
      );
      if (resultado.yaCompletada) {
        mostrarAviso({
          titulo: 'Misión vinculada ya completada',
          tono: 'info',
        });
      } else {
        mostrarAviso({
          titulo: 'Misión vinculada completada',
          detalle: `+${resultado.xpGanada} XP · +${resultado.monedasGanadas} monedas · +${resultado.puntosVinculoGuia} vínculo con la Guía.`,
          tono: 'exito',
        });
      }
    } catch (error) {
      setErrorFormulario(
        error instanceof Error
          ? error.message
          : 'No se pudo marcar la misión como completada.',
      );
    } finally {
      setCompletandoMision(false);
    }
  }

  const cargando =
    expediciones === undefined ||
    personajes === undefined ||
    misiones === undefined ||
    registrosLectura === undefined;

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Expedición"
        descripcion="Sesiones de enfoque cronometradas con reloj real, sin castigos y con tope saludable diario."
      />

      {avisoEstado ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-acento/40 bg-superficie px-4 py-3 text-sm font-medium text-texto"
        >
          {avisoEstado}
        </div>
      ) : null}

      {errorFormulario ? (
        <div
          role="alert"
          className="rounded-xl border border-vinculo/50 bg-superficie px-4 py-3 text-sm font-medium text-texto"
        >
          {errorFormulario}
        </div>
      ) : null}

      {resumenCierre ? (
        <Tarjeta className="space-y-4 border-restauracion/50">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2
                  className="h-5 w-5 shrink-0 text-restauracion"
                  aria-hidden="true"
                />
                <h2 className="text-lg font-semibold text-texto">
                  Resultado de expedición
                </h2>
                <Insignia
                  tono={
                    resumenCierre.resultado.estado === 'completada'
                      ? 'restauracion'
                      : 'neutro'
                  }
                >
                  {resumenCierre.resultado.estado === 'completada'
                    ? 'Completada'
                    : 'Interrumpida proporcional'}
                </Insignia>
              </div>
              <p className="min-w-0 break-words text-sm text-texto-secundario">
                {resumenCierre.actividad} · Tiempo real:{' '}
                <span className="font-medium tabular-nums text-texto">
                  {formatearDuracion(
                    resumenCierre.resultado.duracionRealMs,
                    'transcurrido',
                  )}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setResumenCierre(null);
                setResultadoMision(null);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 text-sm font-medium text-texto hover:border-acento"
            >
              Cerrar resumen
            </button>
          </div>

          {resumenCierre.resultado.xpGanada > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <IndicadorRecurso
                tipo="xp"
                etiqueta="XP por participante"
                valor={resumenCierre.resultado.xpGanada}
                prefijo="+"
              />
              <IndicadorRecurso
                tipo="monedas"
                etiqueta="Monedas"
                valor={resumenCierre.resultado.monedasGanadas}
                prefijo="+"
              />
              <IndicadorRecurso
                tipo="materiales"
                etiqueta="Materiales"
                valor={resumenCierre.resultado.materialesGanados}
                prefijo="+"
              />
              <IndicadorRecurso
                tipo="vinculo"
                etiqueta="Vínculo"
                valor={resumenCierre.resultado.puntosVinculoGanados}
                prefijo="+"
                subtexto="por participante"
              />
            </div>
          ) : (
            <p className="rounded-lg border border-borde bg-superficie-alt p-3 text-sm text-texto-secundario">
              La sesión duró menos de {MIN_RECOMPENSA_MIN} min, por lo que no se
              acreditaron recompensas esta vez. ¡No pasa nada! Cada intento suma
              cuando necesites retomar el ritmo.
            </p>
          )}

          {resumenCierre.resultado.subidasNivel.length > 0 ? (
            <div className="rounded-lg border border-xp/40 bg-superficie-alt p-3 text-sm text-texto">
              <p className="font-semibold">¡Subida de nivel!</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-texto-secundario">
                {resumenCierre.resultado.subidasNivel.map((subida) => (
                  <li key={subida.id}>
                    <span className="font-medium text-texto">{subida.nombre}</span>{' '}
                    pasó del nivel {subida.nivelAnterior} al{' '}
                    <span className="font-semibold tabular-nums text-texto">
                      {subida.nivelNuevo}
                    </span>
                    .
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {resumenCierre.resultado.subidasVinculo.length > 0 ? (
            <div className="rounded-lg border border-vinculo/40 bg-superficie-alt p-3 text-sm text-texto">
              <p className="font-semibold">¡Vínculo fortalecido!</p>
              <ul className="mt-1 list-inside list-disc space-y-0.5 text-texto-secundario">
                {resumenCierre.resultado.subidasVinculo.map((subida) => (
                  <li key={subida.id}>
                    <span className="font-medium text-texto">{subida.nombre}</span>{' '}
                    subió su vínculo de {subida.nivelAnterior} a{' '}
                    <span className="font-semibold tabular-nums text-texto">
                      {subida.nivelNuevo}
                    </span>
                    .
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {resumenCierre.resultado.aplicoTopeDiario ? (
            <p className="rounded-lg border border-acento/40 bg-superficie-alt p-3 text-sm text-texto-secundario">
              Se aplicó el tope saludable diario ({TOPE_DIARIO_MIN} min con
              recompensa plena). El tiempo adicional sigue sumando con rendimiento
              decreciente. Recordá hidratarte y descansar la vista.
            </p>
          ) : null}

          {misionResumen && misionResumen.estado !== 'completada' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-4">
              <p className="text-sm text-texto-secundario">
                Misión vinculada aún pendiente:{' '}
                <span className="font-medium text-texto">
                  {misionResumen.titulo}
                </span>
              </p>
              <button
                type="button"
                disabled={completandoMision}
                onClick={manejarCompletarMisionVinculada}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-4 text-sm font-semibold text-acento-texto hover:opacity-95 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {completandoMision
                  ? 'Guardando…'
                  : 'Marcar misión como completada'}
              </button>
            </div>
          ) : resultadoMision && !resultadoMision.yaCompletada ? (
            <p className="border-t border-borde pt-3 text-sm text-texto-secundario">
              Misión vinculada completada: +{resultadoMision.xpGanada} XP, +
              {resultadoMision.monedasGanadas} monedas y +
              {resultadoMision.puntosVinculoGuia} vínculo con la Guía.
            </p>
          ) : null}
        </Tarjeta>
      ) : null}

      {cargando ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario">
            Cargando estado de expediciones…
          </p>
        </Tarjeta>
      ) : expedicionActiva && tiemposActiva ? (
        <Tarjeta className="space-y-5 border-acento/60">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Insignia tono="acento">Expedición en curso</Insignia>
                {expedicionActiva.misionId !== undefined &&
                mapaMisiones.get(expedicionActiva.misionId) ? (
                  <Insignia tono="neutro" className="break-words">
                    Misión: {mapaMisiones.get(expedicionActiva.misionId)?.titulo}
                  </Insignia>
                ) : null}
              </div>
              <h2 className="min-w-0 break-words text-xl font-bold text-texto">
                {expedicionActiva.actividad}
              </h2>
              <p className="flex flex-wrap items-center gap-1.5 text-sm text-texto-secundario">
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Participan:{' '}
                  {expedicionActiva.personajesIds
                    .map((id) => mapaPersonajes.get(id)?.nombre ?? id)
                    .join(', ')}
                </span>
              </p>
            </div>
          </div>

          <div className="py-2">
            <AnilloTemporizador
              valor={Math.min(
                tiemposActiva.transcurridoMs,
                expedicionActiva.duracionPlanificadaMs,
              )}
              maximo={expedicionActiva.duracionPlanificadaMs}
              textoPrincipal={formatearDuracion(
                tiemposActiva.restanteMs,
                'restante',
              )}
              etiquetaEstado={
                tiemposActiva.finalizada ? 'Finalizando…' : 'Tiempo restante'
              }
              subtexto={`${formatearDuracion(tiemposActiva.transcurridoMs, 'transcurrido')} / ${formatearDuracion(expedicionActiva.duracionPlanificadaMs, 'transcurrido')}`}
              etiquetaAccesible={`Progreso de la expedición: ${expedicionActiva.actividad}`}
              finalizada={tiemposActiva.finalizada}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-4">
            <p className="flex items-center gap-2 text-xs text-texto-secundario">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              Podés cambiar de pestaña o cerrar la app: el reloj real se recupera
              automáticamente al volver.
            </p>
            <button
              type="button"
              onClick={() => setDialogoInterrumpirAbierto(true)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-vinculo/60 bg-superficie-alt px-4 text-sm font-semibold text-texto hover:border-vinculo"
            >
              <Flag className="h-4 w-4 text-vinculo" aria-hidden="true" />
              Interrumpir expedición
            </button>
          </div>
        </Tarjeta>
      ) : (
        <form onSubmit={manejarIniciar} className="space-y-6" noValidate>
          <Tarjeta className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-texto">
                Iniciar nueva expedición
              </h2>
              <Insignia tono="neutro">
                Hoy:{' '}
                <span className="ms-1 tabular-nums">
                  {Math.round(minutosPreviosHoy)} / {TOPE_DIARIO_MIN} min
                </span>
              </Insignia>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={idCampoMision}
                  className="block text-sm font-medium text-texto"
                >
                  Misión vinculada (opcional)
                </label>
                <select
                  id={idCampoMision}
                  value={misionIdSeleccionada}
                  onChange={(e) => manejarCambioMision(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto focus:border-acento focus:outline-none"
                >
                  <option value="">Actividad libre (sin misión)</option>
                  {misionesPendientes.map((mision) => (
                    <option key={mision.id} value={mision.id}>
                      {mision.titulo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={idCampoActividad}
                    className="block text-sm font-medium text-texto"
                  >
                    Actividad
                  </label>
                  <span className="text-xs tabular-nums text-texto-secundario">
                    {actividad.length} / {LIMITES_TEXTO.actividadExpedicion}
                  </span>
                </div>
                <input
                  id={idCampoActividad}
                  type="text"
                  required
                  maxLength={LIMITES_TEXTO.actividadExpedicion}
                  value={actividad}
                  onChange={(e) => {
                    setActividadManual(e.target.value);
                    setErrorActividad(null);
                    setErrorFormulario(null);
                  }}
                  aria-invalid={errorActividad ? true : undefined}
                  aria-describedby={
                    errorActividad ? idErrorActividad : undefined
                  }
                  placeholder="Ej.: Repasar capítulo 3 de algoritmos"
                  className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario focus:border-acento focus:outline-none"
                />
                <MensajeErrorCampo
                  id={idErrorActividad}
                  mensaje={errorActividad}
                />
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-texto">
                Duración de la expedición
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DURACIONES_SUGERIDAS.map((minutos) => {
                  const seleccionada = duracionMin === minutos;
                  const idRadio = `${idCampoDuracion}-opcion-${minutos}`;
                  return (
                    <label
                      key={minutos}
                      htmlFor={idRadio}
                      className={[
                        'flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                        seleccionada
                          ? 'border-acento bg-superficie-alt text-acento'
                          : 'border-borde bg-superficie text-texto hover:bg-superficie-alt',
                      ].join(' ')}
                    >
                      <input
                        id={idRadio}
                        type="radio"
                        name="duracionSugerida"
                        value={minutos}
                        checked={seleccionada}
                        onChange={() => manejarSeleccionRapidaDuracion(minutos)}
                        className="h-4 w-4 accent-acento"
                      />
                      <span className="tabular-nums">{minutos} min</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-col gap-1.5 sm:max-w-xs">
                <label
                  htmlFor={idCampoDuracion}
                  className="text-sm font-medium text-texto-secundario"
                >
                  Duración personalizada (minutos)
                </label>
                <input
                  id={idCampoDuracion}
                  type="text"
                  inputMode="numeric"
                  value={duracionTexto}
                  onChange={(e) => manejarCambioDuracionTexto(e.target.value)}
                  aria-invalid={errorDuracion ? true : undefined}
                  aria-describedby={errorDuracion ? idErrorDuracion : undefined}
                  className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto focus:border-acento focus:outline-none"
                />
                <MensajeErrorCampo
                  id={idErrorDuracion}
                  mensaje={errorDuracion}
                />
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-texto">
                Participantes (entre 1 y {MAX_PARTICIPANTES})
              </legend>
              <p className="text-xs text-texto-secundario">
                Máximo {MAX_PARTICIPANTES} participantes por expedición. Para
                cambiar uno, desmarcá primero a otro integrante.
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {personajes.map((pj) => {
                  const marcado = participantesIds.includes(pj.id);
                  const bloqueado =
                    !marcado && participantesIds.length >= MAX_PARTICIPANTES;
                  const idCheck = `participante-${pj.id}`;
                  return (
                    <label
                      key={pj.id}
                      htmlFor={idCheck}
                      className={[
                        'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors',
                        marcado
                          ? 'border-acento bg-superficie-alt'
                          : 'border-borde bg-superficie hover:bg-superficie-alt',
                        bloqueado ? 'opacity-70' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <input
                        id={idCheck}
                        type="checkbox"
                        checked={marcado}
                        aria-disabled={bloqueado}
                        onChange={() => manejarToggleParticipante(pj.id)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-acento"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-texto">
                          {pj.nombre}
                        </span>
                        <span className="block text-xs text-texto-secundario">
                          {ETIQUETAS_ROL[pj.rol] ?? pj.rol} · Nv. {pj.nivel} ·
                          Vínculo {pj.nivelVinculo}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <MensajeErrorCampo
                id={idErrorParticipantes}
                mensaje={errorParticipantes}
              />
            </fieldset>

            <div className="space-y-3 rounded-xl border border-borde bg-superficie-alt p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-texto">
                  Recompensa estimada
                </h3>
                {rachaActual.bonificacionPorcentaje > 0 ? (
                  <Insignia tono="xp">
                    Bono racha flexible: +{rachaActual.bonificacionPorcentaje}%
                  </Insignia>
                ) : (
                  <Insignia tono="neutro">Sin bono de racha activo</Insignia>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <IndicadorRecurso
                  tipo="xp"
                  etiqueta="XP c/u"
                  valor={vistaPreviaRecompensa.xpGanada}
                  prefijo="+"
                />
                <IndicadorRecurso
                  tipo="monedas"
                  etiqueta="Monedas"
                  valor={vistaPreviaRecompensa.monedasGanadas}
                  prefijo="+"
                />
                <IndicadorRecurso
                  tipo="materiales"
                  etiqueta="Materiales"
                  valor={vistaPreviaRecompensa.materialesGanados}
                  prefijo="+"
                />
                <IndicadorRecurso
                  tipo="vinculo"
                  etiqueta="Vínculo c/u"
                  valor={vistaPreviaRecompensa.puntosVinculo}
                  prefijo="+"
                />
              </div>

              {acercaAlTope ? (
                <p className="rounded-lg border border-acento/40 bg-superficie px-3 py-2 text-xs text-texto-secundario">
                  {minutosPreviosHoy >= TOPE_DIARIO_MIN
                    ? `Ya alcanzaste el tope saludable diario de ${TOPE_DIARIO_MIN} min con recompensa plena. Podés seguir si lo necesitás: las expediciones adicionales suman con rendimiento decreciente, pero un buen descanso también es progreso.`
                    : `Te quedan ${cupoPlenoRestanteMin} min de recompensa plena hoy (tope saludable: ${TOPE_DIARIO_MIN} min). El excedente seguirá sumando con rendimiento decreciente.`}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-texto-secundario">
                {estadoPermiso === 'permitidas' ? (
                  <Bell
                    className="h-4 w-4 shrink-0 text-restauracion"
                    aria-hidden="true"
                  />
                ) : (
                  <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  Notificaciones del navegador:{' '}
                  <strong className="font-semibold text-texto">
                    {ETIQUETAS_PERMISO[estadoPermiso]}
                  </strong>
                </span>
                {estadoPermiso === 'sin_configurar' ? (
                  <button
                    type="button"
                    onClick={manejarSolicitarNotificaciones}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-3 text-xs font-semibold text-texto hover:border-acento"
                  >
                    Activar avisos
                  </button>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={enviando}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-5 text-sm font-semibold text-acento-texto hover:opacity-95 disabled:opacity-60"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {enviando ? 'Iniciando…' : 'Iniciar expedición'}
              </button>
            </div>
          </Tarjeta>
        </form>
      )}

      <Tarjeta className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-texto">
            <Timer className="h-5 w-5 text-acento" aria-hidden="true" />
            Últimas expediciones
          </h2>
          <span className="text-xs text-texto-secundario">
            Máx. 5 más recientes
          </span>
        </div>

        {ultimasExpediciones.length === 0 ? (
          <p className="text-sm text-texto-secundario">
            Todavía no hay expediciones cerradas. Cuando completes o cierres una
            sesión aparecerá acá.
          </p>
        ) : (
          <ul className="divide-y divide-borde">
            {ultimasExpediciones.map((exp) => (
              <li
                key={exp.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 break-words font-medium text-texto">
                      {exp.actividad}
                    </p>
                    <Insignia
                      tono={
                        exp.estado === 'completada' ? 'restauracion' : 'neutro'
                      }
                    >
                      {exp.estado === 'completada'
                        ? 'Completada'
                        : 'Interrumpida'}
                    </Insignia>
                  </div>
                  <p className="text-xs tabular-nums text-texto-secundario">
                    {formatearFechaHoraLocal(exp.finalizadaEn ?? exp.iniciadaEn)}{' '}
                    · Real:{' '}
                    {formatearDuracion(exp.duracionRealMs, 'transcurrido')} ·{' '}
                    {exp.personajesIds
                      .map((id) => mapaPersonajes.get(id)?.nombre ?? id)
                      .join(', ')}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 text-xs tabular-nums text-texto">
                  <Insignia tono="xp">+{exp.xpGanada} XP</Insignia>
                  <Insignia tono="neutro">+{exp.monedasGanadas} mon.</Insignia>
                  {(exp.materialesGanados ?? 0) > 0 ? (
                    <Insignia tono="restauracion">
                      +{exp.materialesGanados} mat.
                    </Insignia>
                  ) : null}
                  {(exp.puntosVinculoGanados ?? 0) > 0 ? (
                    <Insignia tono="vinculo">
                      +{exp.puntosVinculoGanados} vínc.
                    </Insignia>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <DialogoModal
        abierto={dialogoInterrumpirAbierto && Boolean(expedicionActiva)}
        titulo="¿Interrumpir la expedición?"
        descripcion="Podés detenerla en cualquier momento sin penalizaciones."
        onCerrar={() => {
          if (!interrumpiendo) {
            setDialogoInterrumpirAbierto(false);
          }
        }}
      >
        {expedicionActiva && tiemposActiva && estimacionInterrupcion ? (
          <div className="space-y-4">
            <p className="text-sm text-texto-secundario">
              Tiempo real transcurrido:{' '}
              <strong className="font-semibold tabular-nums text-texto">
                {formatearDuracion(tiemposActiva.transcurridoMs, 'transcurrido')}
              </strong>
            </p>

            {estimacionInterrupcion.xpGanada > 0 ? (
              <div className="space-y-2 rounded-lg border border-borde bg-superficie-alt p-3 text-sm">
                <p className="font-medium text-texto">
                  Recompensa proporcional estimada:
                </p>
                <p className="tabular-nums text-texto-secundario">
                  +{estimacionInterrupcion.xpGanada} XP c/u · +
                  {estimacionInterrupcion.monedasGanadas} monedas · +
                  {estimacionInterrupcion.materialesGanados} materiales · +
                  {estimacionInterrupcion.puntosVinculo} vínculo c/u
                </p>
                {estimacionInterrupcion.aplicoTopeDiario ? (
                  <p className="text-xs text-texto-secundario">
                    Incluye ajuste por el tope saludable diario ({TOPE_DIARIO_MIN}{' '}
                    min).
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="rounded-lg border border-borde bg-superficie-alt p-3 text-sm text-texto-secundario">
                Todavía no pasó el mínimo configurado de {MIN_RECOMPENSA_MIN}{' '}
                minuto. Si cerrás la expedición ahora, no se acreditarán
                recompensas ni habrá ninguna penalización.
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={interrumpiendo}
                onClick={manejarConfirmarInterrupcion}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-vinculo/60 bg-superficie-alt px-4 text-sm font-semibold text-texto hover:border-vinculo disabled:opacity-60"
              >
                {interrumpiendo ? 'Cerrando…' : 'Confirmar interrupción'}
              </button>
              <button
                type="button"
                autoFocus
                disabled={interrumpiendo}
                onClick={() => setDialogoInterrumpirAbierto(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-acento px-4 text-sm font-semibold text-acento-texto hover:opacity-95 disabled:opacity-60"
              >
                Continuar expedición
              </button>
            </div>
          </div>
        ) : null}
      </DialogoModal>
    </section>
  );
}
