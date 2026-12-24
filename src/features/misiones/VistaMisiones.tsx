import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Sparkles } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { db } from '../../db/baseDatos';
import {
  completarMisionSinTemporizador,
  crearMision,
  editarMision,
  eliminarMision,
  posponerMisionParaManana,
  reactivarMisionHoy,
} from '../../db/operaciones';
import {
  type LineaDialogoContextual,
  obtenerDialogoEvento,
} from '../../domain/dialogos';
import {
  formatearFechaDDMMAAAA,
  obtenerFechaLocalISO,
  parsearFechaDDMMAAAAaISO,
} from '../../domain/fechas';
import { calcularRecompensaMision } from '../../domain/recompensas';
import type {
  Dificultad,
  EstadoMision,
  Mision,
  Prioridad,
} from '../../domain/tipos';
import { LIMITES_TEXTO, validarTextoCampo } from '../../domain/validacion';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { TarjetaMision } from '../../ui/componentes/TarjetaMision';
import { CajaDialogo } from '../../ui/contenedores/CajaDialogo';
import { AsistentePlanificacion } from './AsistentePlanificacion';

type FiltroMisiones =
  | 'hoy'
  | 'pendientes'
  | 'pospuestas'
  | 'completadas'
  | 'todas';

const OPCIONES_PRIORIDAD: readonly { valor: Prioridad; etiqueta: string }[] = [
  { valor: 'normal', etiqueta: 'Normal' },
  { valor: 'del_dia', etiqueta: 'Del día (×1,5)' },
];

const OPCIONES_DIFICULTAD: readonly { valor: Dificultad; etiqueta: string }[] =
  [
    { valor: 'baja', etiqueta: 'Baja' },
    { valor: 'media', etiqueta: 'Media' },
    { valor: 'alta', etiqueta: 'Alta' },
  ];

const OPCIONES_FILTRO: readonly { valor: FiltroMisiones; etiqueta: string }[] =
  [
    { valor: 'hoy', etiqueta: 'Hoy' },
    { valor: 'pendientes', etiqueta: 'Pendientes' },
    { valor: 'pospuestas', etiqueta: 'Pospuestas' },
    { valor: 'completadas', etiqueta: 'Completadas' },
    { valor: 'todas', etiqueta: 'Todas' },
  ];

const ORDEN_ESTADO: Record<EstadoMision, number> = {
  pendiente: 0,
  pospuesta: 1,
  completada: 2,
};

function perteneceAHoy(mision: Mision, hoyISO: string): boolean {
  if (mision.estado === 'completada') {
    const fechaCierre = mision.completadaEn
      ? obtenerFechaLocalISO(new Date(mision.completadaEn))
      : mision.fecha;
    return fechaCierre === hoyISO || mision.fecha === hoyISO;
  }
  return mision.estado === 'pendiente' && mision.fecha <= hoyISO;
}

function coincidirFiltro(
  mision: Mision,
  filtro: FiltroMisiones,
  hoyISO: string,
): boolean {
  switch (filtro) {
    case 'hoy':
      return perteneceAHoy(mision, hoyISO);
    case 'pendientes':
      return mision.estado === 'pendiente';
    case 'pospuestas':
      return mision.estado === 'pospuesta';
    case 'completadas':
      return mision.estado === 'completada';
    case 'todas':
      return true;
  }
}

/** Vista funcional del tablero diario de misiones sin penalización (RF-01, RN-02, RN-03). */
export function VistaMisiones() {
  const misiones = useLiveQuery(() => db.misiones.toArray());
  const estadoJugador = useLiveQuery(() => db.estadoJugador.get('principal'));
  const nombreJugador = estadoJugador?.nombreJugador;
  const { mostrarAviso } = useAvisos();
  const hoyISO = obtenerFechaLocalISO();

  const [asistenteAbierto, setAsistenteAbierto] = useState(false);
  const [dialogoEvento, setDialogoEvento] =
    useState<LineaDialogoContextual | null>(null);

  const [tituloNuevo, setTituloNuevo] = useState('');
  const [prioridadNueva, setPrioridadNueva] = useState<Prioridad>('normal');
  const [dificultadNueva, setDificultadNueva] = useState<Dificultad>('media');
  const [errorAlta, setErrorAlta] = useState<string | null>(null);
  const [guardandoAlta, setGuardandoAlta] = useState(false);

  const [filtro, setFiltro] = useState<FiltroMisiones>('hoy');
  const [aviso, setAviso] = useState<string | null>(null);

  const [misionEnEdicion, setMisionEnEdicion] = useState<Mision | null>(null);
  const [tituloEdicion, setTituloEdicion] = useState('');
  const [prioridadEdicion, setPrioridadEdicion] = useState<Prioridad>('normal');
  const [dificultadEdicion, setDificultadEdicion] =
    useState<Dificultad>('media');
  const [fechaEdicion, setFechaEdicion] = useState(() =>
    formatearFechaDDMMAAAA(hoyISO),
  );
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);
  const [errorFechaEdicion, setErrorFechaEdicion] = useState<string | null>(
    null,
  );

  const [misionAEliminar, setMisionAEliminar] = useState<Mision | null>(null);

  const recompensaVistaPrevia = useMemo(
    () => calcularRecompensaMision(dificultadNueva, prioridadNueva),
    [dificultadNueva, prioridadNueva],
  );

  const conteosFiltro = useMemo(() => {
    const base: Record<FiltroMisiones, number> = {
      hoy: 0,
      pendientes: 0,
      pospuestas: 0,
      completadas: 0,
      todas: 0,
    };
    if (!misiones) {
      return base;
    }
    base.todas = misiones.length;
    for (const mision of misiones) {
      if (perteneceAHoy(mision, hoyISO)) {
        base.hoy += 1;
      }
      if (mision.estado === 'pendiente') {
        base.pendientes += 1;
      } else if (mision.estado === 'pospuesta') {
        base.pospuestas += 1;
      } else if (mision.estado === 'completada') {
        base.completadas += 1;
      }
    }
    return base;
  }, [misiones, hoyISO]);

  const misionesFiltradas = useMemo(() => {
    if (!misiones) {
      return [];
    }
    return misiones
      .filter((mision) => coincidirFiltro(mision, filtro, hoyISO))
      .toSorted((a, b) => {
        const difEstado = ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado];
        if (difEstado !== 0) {
          return difEstado;
        }
        const prioA = a.prioridad === 'del_dia' ? 0 : 1;
        const prioB = b.prioridad === 'del_dia' ? 0 : 1;
        if (prioA !== prioB) {
          return prioA - prioB;
        }
        if (a.fecha !== b.fecha) {
          return a.fecha.localeCompare(b.fecha);
        }
        return b.creadaEn - a.creadaEn;
      });
  }, [misiones, filtro, hoyISO]);

  async function manejarCrearMision(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const validacion = validarTextoCampo(tituloNuevo, {
      max: LIMITES_TEXTO.tituloMision,
      etiqueta: 'título de la misión',
      requerido: true,
    });
    if (!validacion.ok) {
      setErrorAlta(
        validacion.error ?? 'Escribí un título válido para la misión.',
      );
      return;
    }
    const limpio = validacion.valorLimpio;

    setErrorAlta(null);
    setGuardandoAlta(true);
    try {
      await crearMision({
        titulo: limpio,
        prioridad: prioridadNueva,
        dificultad: dificultadNueva,
        fecha: hoyISO,
      });
      setTituloNuevo('');
      setPrioridadNueva('normal');
      setDificultadNueva('media');
      const mensaje = `Misión "${limpio}" agregada para hoy.`;
      setAviso(mensaje);
      mostrarAviso({
        titulo: 'Misión agregada',
        detalle: mensaje,
        tono: 'exito',
      });
    } catch (error) {
      setErrorAlta(
        error instanceof Error
          ? error.message
          : 'No se pudo crear la misión.',
      );
    } finally {
      setGuardandoAlta(false);
    }
  }

  async function manejarCompletar(mision: Mision) {
    if (mision.id === undefined) {
      return;
    }
    try {
      const resultado = await completarMisionSinTemporizador(mision.id);
      if (resultado.yaCompletada) {
        const mensaje = `"${mision.titulo}" ya estaba completada.`;
        setAviso(mensaje);
        mostrarAviso({ titulo: 'Sin cambios', detalle: mensaje, tono: 'info' });
        return;
      }

      const partes = [
        `+${resultado.xpGanada} XP`,
        `+${resultado.monedasGanadas} monedas`,
        `+${resultado.puntosVinculoGuia} vínculo con la Guía`,
      ];

      if (resultado.subidasNivel.length > 0) {
        const nombres = resultado.subidasNivel
          .map((cambio) => `${cambio.nombre} (nivel ${cambio.nivelNuevo})`)
          .join(', ');
        partes.push(`Subieron de nivel: ${nombres}`);
      }

      if (resultado.subidasVinculo.length > 0) {
        const nombres = resultado.subidasVinculo
          .map(
            (cambio) =>
              `${cambio.nombre} (vínculo ${cambio.nivelNuevo})`,
          )
          .join(', ');
        partes.push(`Subió el vínculo: ${nombres}`);
      }

      const detalle = partes.join(' · ');
      setAviso(`Completaste "${mision.titulo}": ${detalle}.`);
      mostrarAviso({
        titulo: `Misión completada: ${mision.titulo}`,
        detalle,
        tono: 'xp',
      });

      const eventoDialogo =
        resultado.subidasNivel.length > 0
          ? 'subidaNivel'
          : resultado.subidasVinculo.length > 0
            ? 'subidaVinculo'
            : 'misionCompletada';
      const personajeDialogoId =
        resultado.subidasNivel.length > 0
          ? resultado.subidasNivel[0].id
          : resultado.subidasVinculo.length > 0
            ? resultado.subidasVinculo[0].id
            : 'guia';
      const lineaDialogo = obtenerDialogoEvento(eventoDialogo, {
        personajeId: personajeDialogoId,
        nombreJugador,
        semilla: mision.id,
      });
      if (lineaDialogo) {
        setDialogoEvento(lineaDialogo);
      }
    } catch (error) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No se pudo completar la misión.';
      setAviso(mensaje);
      mostrarAviso({ titulo: 'Error', detalle: mensaje, tono: 'alerta' });
    }
  }

  async function manejarPosponer(mision: Mision) {
    if (mision.id === undefined) {
      return;
    }
    try {
      await posponerMisionParaManana(mision.id, hoyISO);
      const mensaje = `"${mision.titulo}" se movió para mañana sin penalización.`;
      setAviso(mensaje);
      mostrarAviso({
        titulo: 'Misión pospuesta',
        detalle: mensaje,
        tono: 'info',
      });
    } catch (error) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No se pudo posponer la misión.';
      setAviso(mensaje);
      mostrarAviso({ titulo: 'Error', detalle: mensaje, tono: 'alerta' });
    }
  }

  async function manejarReactivar(mision: Mision) {
    if (mision.id === undefined) {
      return;
    }
    try {
      await reactivarMisionHoy(mision.id, hoyISO);
      const mensaje = `"${mision.titulo}" volvió a tu tablero de hoy.`;
      setAviso(mensaje);
      mostrarAviso({
        titulo: 'Misión reactivada',
        detalle: mensaje,
        tono: 'info',
      });
    } catch (error) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No se pudo traer la misión a hoy.';
      setAviso(mensaje);
      mostrarAviso({ titulo: 'Error', detalle: mensaje, tono: 'alerta' });
    }
  }

  function abrirEdicion(mision: Mision) {
    if (mision.estado === 'completada') {
      mostrarAviso({
        titulo: 'Misión completada',
        detalle:
          'Las misiones completadas no se pueden editar para preservar tus recompensas.',
        tono: 'alerta',
      });
      return;
    }
    setMisionEnEdicion(mision);
    setTituloEdicion(mision.titulo);
    setPrioridadEdicion(mision.prioridad);
    setDificultadEdicion(mision.dificultad);
    setFechaEdicion(formatearFechaDDMMAAAA(mision.fecha));
    setErrorEdicion(null);
    setErrorFechaEdicion(null);
  }

  function solicitarEliminacion(mision: Mision) {
    if (mision.estado === 'completada') {
      mostrarAviso({
        titulo: 'Misión completada',
        detalle:
          'Las misiones completadas no se pueden eliminar para preservar tus recompensas.',
        tono: 'alerta',
      });
      return;
    }
    setMisionAEliminar(mision);
  }

  function cerrarEdicion() {
    setMisionEnEdicion(null);
    setErrorEdicion(null);
    setErrorFechaEdicion(null);
  }

  async function manejarGuardarEdicion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!misionEnEdicion || misionEnEdicion.id === undefined) {
      return;
    }
    if (misionEnEdicion.estado === 'completada') {
      cerrarEdicion();
      mostrarAviso({
        titulo: 'Misión completada',
        detalle:
          'Las misiones completadas no se pueden editar para preservar tus recompensas.',
        tono: 'alerta',
      });
      return;
    }

    const validacionTitulo = validarTextoCampo(tituloEdicion, {
      max: LIMITES_TEXTO.tituloMision,
      etiqueta: 'título',
      requerido: true,
    });
    const fechaISO = parsearFechaDDMMAAAAaISO(fechaEdicion);

    if (!validacionTitulo.ok) {
      setErrorEdicion(
        validacionTitulo.error ?? 'El título no puede quedar vacío.',
      );
    }
    if (!fechaISO) {
      setErrorFechaEdicion('Ingresá una fecha válida en formato DD/MM/AAAA.');
    }
    if (!validacionTitulo.ok || !fechaISO) {
      return;
    }

    const limpio = validacionTitulo.valorLimpio;

    try {
      await editarMision(misionEnEdicion.id, {
        titulo: limpio,
        prioridad: prioridadEdicion,
        dificultad: dificultadEdicion,
        fecha: fechaISO,
      });
      cerrarEdicion();
      const mensaje = `Cambios guardados en "${limpio}".`;
      setAviso(mensaje);
      mostrarAviso({
        titulo: 'Misión actualizada',
        detalle: mensaje,
        tono: 'exito',
      });
    } catch (error) {
      setErrorEdicion(
        error instanceof Error
          ? error.message
          : 'No se pudieron guardar los cambios.',
      );
    }
  }

  async function confirmarEliminacion() {
    if (!misionAEliminar || misionAEliminar.id === undefined) {
      return;
    }
    if (misionAEliminar.estado === 'completada') {
      setMisionAEliminar(null);
      mostrarAviso({
        titulo: 'Misión completada',
        detalle:
          'Las misiones completadas no se pueden eliminar para preservar tus recompensas.',
        tono: 'alerta',
      });
      return;
    }
    const titulo = misionAEliminar.titulo;
    try {
      await eliminarMision(misionAEliminar.id);
      setMisionAEliminar(null);
      const mensaje = `Misión "${titulo}" eliminada.`;
      setAviso(mensaje);
      mostrarAviso({
        titulo: 'Misión eliminada',
        detalle: mensaje,
        tono: 'info',
      });
    } catch (error) {
      setMisionAEliminar(null);
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No se pudo eliminar la misión.';
      setAviso(mensaje);
      mostrarAviso({ titulo: 'Error', detalle: mensaje, tono: 'alerta' });
    }
  }

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Misiones"
        descripcion="Organizá tus objetivos diarios con flexibilidad y sin penalizaciones."
      />

      {aviso ? (
        <div
          role="status"
          className="rounded-xl border border-restauracion/40 bg-superficie p-4 text-sm font-medium text-texto"
        >
          {aviso}
        </div>
      ) : null}

      {dialogoEvento ? (
        <div className="space-y-2">
          <CajaDialogo
            hablante={dialogoEvento.hablante}
            texto={dialogoEvento.texto}
            sprite={dialogoEvento.sprite}
            expresion={dialogoEvento.expresion}
            nombreJugador={nombreJugador}
            tituloResumen={`${dialogoEvento.hablante} comenta tu progreso`}
            abiertoPorDefecto
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setDialogoEvento(null)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie px-3.5 text-sm font-medium text-texto-secundario hover:border-acento hover:text-texto"
            >
              Ocultar
            </button>
          </div>
        </div>
      ) : null}

      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-texto">Alta rápida</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Insignia tono="neutro">
              Fecha: {formatearFechaDDMMAAAA(hoyISO)}
            </Insignia>
            <button
              type="button"
              onClick={() => setAsistenteAbierto(true)}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento"
            >
              <Sparkles className="h-4 w-4 text-acento" aria-hidden="true" />
              Planificar con la Guía
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void manejarCrearMision(e)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="titulo-mision-nueva"
                className="block text-sm font-medium text-texto"
              >
                Título de la misión
              </label>
              <span className="text-xs tabular-nums text-texto-secundario">
                {tituloNuevo.length} / {LIMITES_TEXTO.tituloMision}
              </span>
            </div>
            <input
              id="titulo-mision-nueva"
              type="text"
              value={tituloNuevo}
              onChange={(evento) => {
                setTituloNuevo(evento.target.value);
                if (errorAlta) {
                  setErrorAlta(null);
                }
              }}
              placeholder="Ej. Repasar apuntes de análisis"
              maxLength={LIMITES_TEXTO.tituloMision}
              required
              aria-invalid={errorAlta ? true : undefined}
              aria-describedby={
                errorAlta ? 'error-titulo-mision-nueva' : undefined
              }
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-base text-texto placeholder:text-texto-secundario"
            />
            <MensajeErrorCampo
              id="error-titulo-mision-nueva"
              mensaje={errorAlta}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-texto">
                Prioridad
              </legend>
              <div className="flex flex-wrap gap-2">
                {OPCIONES_PRIORIDAD.map((opcion) => (
                  <label
                    key={opcion.valor}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-sm text-texto has-[:checked]:border-acento has-[:checked]:font-semibold"
                  >
                    <input
                      type="radio"
                      name="prioridad-nueva"
                      value={opcion.valor}
                      checked={prioridadNueva === opcion.valor}
                      onChange={() => setPrioridadNueva(opcion.valor)}
                      className="h-4 w-4 accent-acento"
                    />
                    {opcion.etiqueta}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-texto">
                Dificultad
              </legend>
              <div className="flex flex-wrap gap-2">
                {OPCIONES_DIFICULTAD.map((opcion) => (
                  <label
                    key={opcion.valor}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-sm text-texto has-[:checked]:border-acento has-[:checked]:font-semibold"
                  >
                    <input
                      type="radio"
                      name="dificultad-nueva"
                      value={opcion.valor}
                      checked={dificultadNueva === opcion.valor}
                      onChange={() => setDificultadNueva(opcion.valor)}
                      className="h-4 w-4 accent-acento"
                    />
                    {opcion.etiqueta}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-texto-secundario">
                Recompensa estimada:
              </span>
              <IndicadorRecurso
                tipo="xp"
                etiqueta="XP"
                valor={recompensaVistaPrevia.xp}
                prefijo="+"
                compacto
              />
              <IndicadorRecurso
                tipo="monedas"
                etiqueta="monedas"
                valor={recompensaVistaPrevia.monedas}
                prefijo="+"
                compacto
              />
              <IndicadorRecurso
                tipo="vinculo"
                etiqueta="vínculo Guía"
                valor={recompensaVistaPrevia.puntosVinculoGuia}
                prefijo="+"
                compacto
              />
            </div>
            <button
              type="submit"
              disabled={guardandoAlta}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Agregar misión
            </button>
          </div>
        </form>
      </Tarjeta>

      <search aria-label="Filtrar misiones">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-texto">
            Filtrar tablero
          </legend>
          <div className="flex flex-wrap gap-2">
            {OPCIONES_FILTRO.map((opcion) => (
              <label
                key={opcion.valor}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie px-3 py-2 text-sm text-texto has-[:checked]:border-acento has-[:checked]:bg-superficie-alt has-[:checked]:font-semibold"
              >
                <input
                  type="radio"
                  name="filtro-misiones"
                  value={opcion.valor}
                  checked={filtro === opcion.valor}
                  onChange={() => setFiltro(opcion.valor)}
                  className="h-4 w-4 accent-acento"
                />
                <span>{opcion.etiqueta}</span>
                <span className="tabular-nums text-xs text-texto-secundario">
                  ({conteosFiltro[opcion.valor]})
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </search>

      {misiones === undefined ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando…
          </p>
        </Tarjeta>
      ) : misionesFiltradas.length === 0 ? (
        <Tarjeta className="space-y-1 text-center">
          <p className="text-base font-medium text-texto">
            No hay misiones en esta vista.
          </p>
          <p className="text-sm text-texto-secundario">
            Podés crear una nueva misión arriba o cambiar el filtro. Recordá que
            descansar o posponer no tiene penalización.
          </p>
        </Tarjeta>
      ) : (
        <ul className="space-y-3">
          {misionesFiltradas.map((mision) => {
            const recompensa = calcularRecompensaMision(
              mision.dificultad,
              mision.prioridad,
            );

            return (
              <li key={mision.id}>
                <TarjetaMision
                  mision={mision}
                  hoyISO={hoyISO}
                  recompensa={recompensa}
                  onCompletar={(item) => void manejarCompletar(item)}
                  onEditar={abrirEdicion}
                  onPosponer={(item) => void manejarPosponer(item)}
                  onReactivar={(item) => void manejarReactivar(item)}
                  onEliminar={solicitarEliminacion}
                />
              </li>
            );
          })}
        </ul>
      )}

      <DialogoModal
        abierto={misionEnEdicion !== null}
        titulo="Editar misión"
        onCerrar={cerrarEdicion}
      >
        <form
          onSubmit={(e) => void manejarGuardarEdicion(e)}
          noValidate
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="titulo-mision-edicion"
                className="block text-sm font-medium text-texto"
              >
                Título
              </label>
              <span className="text-xs tabular-nums text-texto-secundario">
                {tituloEdicion.length} / {LIMITES_TEXTO.tituloMision}
              </span>
            </div>
            <input
              id="titulo-mision-edicion"
              type="text"
              value={tituloEdicion}
              onChange={(evento) => {
                setTituloEdicion(evento.target.value);
                if (errorEdicion) {
                  setErrorEdicion(null);
                }
              }}
              maxLength={LIMITES_TEXTO.tituloMision}
              required
              aria-invalid={errorEdicion ? true : undefined}
              aria-describedby={
                errorEdicion ? 'error-titulo-mision-edicion' : undefined
              }
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-base text-texto"
            />
            <MensajeErrorCampo
              id="error-titulo-mision-edicion"
              mensaje={errorEdicion}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="fecha-mision-edicion"
              className="block text-sm font-medium text-texto"
            >
              Fecha asignada (DD/MM/AAAA)
            </label>
            <input
              id="fecha-mision-edicion"
              type="text"
              inputMode="numeric"
              placeholder="DD/MM/AAAA"
              maxLength={10}
              value={fechaEdicion}
              onChange={(evento) => {
                setFechaEdicion(evento.target.value);
                if (errorFechaEdicion) {
                  setErrorFechaEdicion(null);
                }
              }}
              aria-invalid={errorFechaEdicion ? true : undefined}
              aria-describedby={
                errorFechaEdicion ? 'error-fecha-mision-edicion' : undefined
              }
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-base text-texto"
            />
            <MensajeErrorCampo
              id="error-fecha-mision-edicion"
              mensaje={errorFechaEdicion}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-texto">
              Prioridad
            </legend>
            <div className="flex flex-wrap gap-2">
              {OPCIONES_PRIORIDAD.map((opcion) => (
                <label
                  key={opcion.valor}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-sm text-texto has-[:checked]:border-acento has-[:checked]:font-semibold"
                >
                  <input
                    type="radio"
                    name="prioridad-edicion"
                    value={opcion.valor}
                    checked={prioridadEdicion === opcion.valor}
                    onChange={() => setPrioridadEdicion(opcion.valor)}
                    className="h-4 w-4 accent-acento"
                  />
                  {opcion.etiqueta}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-texto">
              Dificultad
            </legend>
            <div className="flex flex-wrap gap-2">
              {OPCIONES_DIFICULTAD.map((opcion) => (
                <label
                  key={opcion.valor}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-sm text-texto has-[:checked]:border-acento has-[:checked]:font-semibold"
                >
                  <input
                    type="radio"
                    name="dificultad-edicion"
                    value={opcion.valor}
                    checked={dificultadEdicion === opcion.valor}
                    onChange={() => setDificultadEdicion(opcion.valor)}
                    className="h-4 w-4 accent-acento"
                  />
                  {opcion.etiqueta}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={cerrarEdicion}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90"
            >
              Guardar cambios
            </button>
          </div>
        </form>
      </DialogoModal>

      <DialogoModal
        abierto={misionAEliminar !== null}
        titulo="Eliminar misión"
        descripcion="Esta acción quitará la misión de tu tablero local y no se puede deshacer."
        onCerrar={() => setMisionAEliminar(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-texto">
            ¿Querés eliminar{' '}
            <strong className="font-semibold">
              {misionAEliminar?.titulo}
            </strong>
            ?
          </p>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => setMisionAEliminar(null)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void confirmarEliminacion()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-vinculo px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90"
            >
              Eliminar
            </button>
          </div>
        </div>
      </DialogoModal>

      <AsistentePlanificacion
        abierto={asistenteAbierto}
        nombreJugador={nombreJugador}
        hoyISO={hoyISO}
        onCerrar={() => setAsistenteAbierto(false)}
        onCompletado={(cantidadCreadas) => {
          setAviso(
            cantidadCreadas === 1
              ? 'Se agregó 1 misión planificada para hoy.'
              : `Se agregaron ${cantidadCreadas} misiones planificadas para hoy.`,
          );
        }}
      />
    </section>
  );
}
