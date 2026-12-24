import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarHeart,
  CheckSquare,
  ChevronDown,
  Clock,
  Database,
  Download,
  Flame,
  Lock,
  Search,
  Sparkles,
  UserRoundPen,
} from 'lucide-react';
import { type ChangeEvent, useId, useMemo, useState } from 'react';
import balance from '../../content/balance.json';
import { db, inicializarBaseDatos } from '../../db/baseDatos';
import {
  descargarRespaldo,
  importarRespaldo,
  leerArchivoRespaldo,
} from '../../db/respaldo';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import { RESPALDO_NOMBRE_JUGADOR } from '../../domain/interpolacionTexto';
import { calcularRachaFlexible } from '../../domain/rachas';
import type { Respaldo } from '../../domain/tipos';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import { DialogoNombreJugador } from '../pueblo/DialogoNombreJugador';
import {
  type TipoFiltroHistorial,
  construirEventosHistorial,
  formatearDuracionMinutos,
  formatearFechaHistorial,
  obtenerMinutosExpedicionCerrada,
  recolectarFechasActivasHistorial,
} from './eventosHistorial';

const FILTROS_TIPO: readonly {
  valor: TipoFiltroHistorial;
  etiqueta: string;
}[] = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'misiones', etiqueta: 'Misiones' },
  { valor: 'expediciones', etiqueta: 'Expediciones' },
  { valor: 'lecturas', etiqueta: 'Lecturas' },
];

/** Vista del historial unificado y panel de racha flexible sin castigos (RF-05, RN-02). */
export function VistaHistorial() {
  const idGrupoFiltro = useId();
  const idBusqueda = useId();
  const idArchivoRespaldo = useId();
  const { mostrarAviso } = useAvisos();

  const datos = useLiveQuery(async () => {
    const [misiones, expediciones, registrosLectura, libros, estadoJugador] =
      await Promise.all([
        db.misiones.toArray(),
        db.expediciones.toArray(),
        db.registrosLectura.toArray(),
        db.libros.toArray(),
        db.estadoJugador.get('principal'),
      ]);
    return {
      misiones,
      expediciones,
      registrosLectura,
      libros,
      estadoJugador,
    };
  });

  const [filtroTipo, setFiltroTipo] = useState<TipoFiltroHistorial>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [dialogoNombreAbierto, setDialogoNombreAbierto] = useState(false);
  const [exportandoRespaldo, setExportandoRespaldo] = useState(false);
  const [leyendoRespaldo, setLeyendoRespaldo] = useState(false);
  const [importandoRespaldo, setImportandoRespaldo] = useState(false);
  const [estadoRespaldo, setEstadoRespaldo] = useState<string | null>(null);
  const [errorRespaldo, setErrorRespaldo] = useState<string | null>(null);
  const [respaldoPendiente, setRespaldoPendiente] = useState<{
    nombreArchivo: string;
    respaldo: Respaldo;
  } | null>(null);

  async function manejarExportarRespaldo() {
    setErrorRespaldo(null);
    setEstadoRespaldo(null);
    setExportandoRespaldo(true);
    try {
      await descargarRespaldo();
      const mensaje = 'Respaldo JSON generado y descargado correctamente.';
      setEstadoRespaldo(mensaje);
      mostrarAviso({
        titulo: 'Respaldo exportado',
        detalle: mensaje,
        tono: 'exito',
      });
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No se pudo exportar el respaldo local.';
      setErrorRespaldo(mensaje);
      mostrarAviso({
        titulo: 'Error al exportar',
        detalle: mensaje,
        tono: 'alerta',
      });
    } finally {
      setExportandoRespaldo(false);
    }
  }

  async function manejarSeleccionArchivoRespaldo(
    evento: ChangeEvent<HTMLInputElement>,
  ) {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) {
      return;
    }

    setErrorRespaldo(null);
    setEstadoRespaldo(null);
    setLeyendoRespaldo(true);
    try {
      const respaldo = await leerArchivoRespaldo(archivo);
      setRespaldoPendiente({ nombreArchivo: archivo.name, respaldo });
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo de respaldo.';
      setErrorRespaldo(mensaje);
    } finally {
      setLeyendoRespaldo(false);
    }
  }

  async function manejarConfirmarImportacion() {
    if (!respaldoPendiente) {
      return;
    }
    const { nombreArchivo, respaldo } = respaldoPendiente;
    setErrorRespaldo(null);
    setEstadoRespaldo(null);
    setImportandoRespaldo(true);
    try {
      await importarRespaldo(respaldo);
      await inicializarBaseDatos();
      setRespaldoPendiente(null);
      const mensaje = `Se restauraron los datos desde «${nombreArchivo}».`;
      setEstadoRespaldo(mensaje);
      window.setTimeout(() => {
        mostrarAviso({
          titulo: 'Respaldo restaurado',
          detalle: mensaje,
          tono: 'exito',
        });
      }, 0);
    } catch (err) {
      const mensaje =
        err instanceof Error
          ? err.message
          : 'No se pudo restaurar el respaldo seleccionado.';
      setRespaldoPendiente(null);
      setErrorRespaldo(mensaje);
      window.setTimeout(() => {
        mostrarAviso({
          titulo: 'Error al importar',
          detalle: mensaje,
          tono: 'alerta',
        });
      }, 0);
    } finally {
      setImportandoRespaldo(false);
    }
  }

  const analisis = useMemo(() => {
    if (!datos) {
      return null;
    }

    const hoyISO = obtenerFechaLocalISO();
    const fechasActivas = recolectarFechasActivasHistorial(
      datos.misiones,
      datos.expediciones,
      datos.registrosLectura,
    );
    const racha = calcularRachaFlexible(fechasActivas, hoyISO);

    const eventos = construirEventosHistorial(datos);

    const minutosExpediciones = datos.expediciones
      .filter((exp) => exp.estado !== 'activa')
      .reduce((acum, exp) => acum + obtenerMinutosExpedicionCerrada(exp), 0);
    const minutosLectura = datos.registrosLectura.reduce(
      (acum, reg) => acum + Math.max(0, reg.minutos),
      0,
    );
    const tiempoTotalMin = minutosExpediciones + minutosLectura;

    const misionesCompletadas = datos.misiones.filter(
      (m) => m.estado === 'completada',
    ).length;
    const librosCompletados = datos.libros.filter(
      (l) => l.estado === 'completado',
    ).length;

    return {
      racha,
      eventos,
      tiempoTotalMin,
      minutosExpediciones,
      minutosLectura,
      misionesCompletadas,
      librosCompletados,
    };
  }, [datos]);

  const eventosFiltrados = useMemo(() => {
    if (!analisis) {
      return [];
    }
    const consulta = busqueda.trim().toLowerCase();

    return analisis.eventos
      .filter((evento) => {
        if (filtroTipo === 'misiones' && evento.tipo !== 'mision') {
          return false;
        }
        if (filtroTipo === 'expediciones' && evento.tipo !== 'expedicion') {
          return false;
        }
        if (filtroTipo === 'lecturas' && evento.tipo !== 'lectura') {
          return false;
        }
        if (!consulta) {
          return true;
        }
        return (
          evento.titulo.toLowerCase().includes(consulta) ||
          (evento.subtitulo?.toLowerCase().includes(consulta) ?? false) ||
          evento.etiquetaTipo.toLowerCase().includes(consulta)
        );
      })
      .toSorted((a, b) => {
        if (a.fechaISO !== b.fechaISO) {
          return b.fechaISO.localeCompare(a.fechaISO);
        }
        return b.ordenTiempo - a.ordenTiempo;
      });
  }, [analisis, filtroTipo, busqueda]);

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Historial"
        descripcion="Línea de tiempo unificada, tiempo enfocado y racha flexible."
      />

      {analisis === null ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando historial…
          </p>
        </Tarjeta>
      ) : (
        <>
          <Tarjeta className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame
                  className="h-5 w-5 text-racha"
                  aria-hidden="true"
                />
                <h2 className="text-lg font-semibold text-texto">
                  Racha flexible
                </h2>
              </div>
              <IndicadorRecurso
                compacto
                tipo="racha"
                etiqueta="bonificación"
                valor={analisis.racha.bonificacionPorcentaje}
                prefijo="+"
                sufijo="%"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <IndicadorRecurso
                tipo="racha"
                etiqueta="Racha flexible actual"
                valor={analisis.racha.rachaActual}
                sufijo=" d"
                subtexto={`${analisis.racha.diasActivosTotales} ${analisis.racha.diasActivosTotales === 1 ? 'día activo total' : 'días activos totales'}`}
              />
              <IndicadorRecurso
                tipo="racha"
                etiqueta="Días activos totales"
                valor={analisis.racha.diasActivosTotales}
                subtexto="Nunca se pierden"
              />
              <IndicadorRecurso
                tipo="racha"
                etiqueta="Mejor racha"
                valor={analisis.racha.mejorRacha}
                sufijo=" d"
                subtexto="Histórico personal"
              />
              <IndicadorRecurso
                tipo="xp"
                etiqueta="Bonificación activa"
                valor={analisis.racha.bonificacionPorcentaje}
                prefijo="+"
                sufijo="%"
                subtexto={`Tope +${balance.racha.bonificacionMaximaPorcentaje}%`}
              />
            </div>

            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-borde bg-superficie-alt/50 p-3.5 text-sm text-texto"
            >
              {analisis.racha.enDescansoHoy ? (
                <>
                  <CalendarHeart
                    className="mt-0.5 h-5 w-5 shrink-0 text-vinculo"
                    aria-hidden="true"
                  />
                  <p className="text-texto-secundario">
                    <strong className="text-texto">
                      Hoy estás en día de descanso.
                    </strong>{' '}
                    Descansar también es parte del proceso: tus{' '}
                    {analisis.racha.diasActivosTotales}{' '}
                    {analisis.racha.diasActivosTotales === 1
                      ? 'día activo total permanece intacto'
                      : 'días activos totales permanecen intactos'}{' '}
                    y podés tomar hasta{' '}
                    {balance.racha.diasDescansoPermitidosPorSemana} días de
                    pausa por semana sin perder tu racha flexible.
                  </p>
                </>
              ) : (
                <>
                  <Sparkles
                    className="mt-0.5 h-5 w-5 shrink-0 text-restauracion"
                    aria-hidden="true"
                  />
                  <p className="text-texto-secundario">
                    <strong className="text-texto">
                      ¡Ya sumaste actividad hoy!
                    </strong>{' '}
                    Cada misión, expedición o sesión de lectura cuenta para tu
                    constancia sin presiones.
                  </p>
                </>
              )}
            </div>
          </Tarjeta>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Tarjeta className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie-alt">
                <Clock className="h-5 w-5 text-xp" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-texto-secundario">
                  Tiempo total enfocado
                </p>
                <p className="text-xl font-bold tabular-nums text-texto">
                  {formatearDuracionMinutos(analisis.tiempoTotalMin)}
                </p>
                <p className="text-[11px] tabular-nums text-texto-secundario">
                  {formatearDuracionMinutos(analisis.minutosExpediciones)}{' '}
                  expediciones ·{' '}
                  {formatearDuracionMinutos(analisis.minutosLectura)} lectura
                </p>
              </div>
            </Tarjeta>

            <Tarjeta className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie-alt">
                <CheckSquare
                  className="h-5 w-5 text-acento"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-texto-secundario">
                  Misiones completadas
                </p>
                <p className="text-xl font-bold tabular-nums text-texto">
                  {analisis.misionesCompletadas}
                </p>
              </div>
            </Tarjeta>

            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Libros completados"
              valor={analisis.librosCompletados}
              subtexto="Colección finalizada"
            />
          </div>

          <search className="rounded-xl border border-borde bg-superficie p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-semibold text-texto-secundario">
                  Filtrar por tipo
                </legend>
                <div className="flex flex-wrap gap-2">
                  {FILTROS_TIPO.map((opcion) => {
                    const activo = filtroTipo === opcion.valor;
                    return (
                      <label
                        key={opcion.valor}
                        className={[
                          'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
                          activo
                            ? 'border-acento bg-superficie-alt text-acento'
                            : 'border-borde bg-superficie text-texto hover:border-acento/60',
                        ].join(' ')}
                      >
                        <input
                          type="radio"
                          name={`${idGrupoFiltro}-tipo`}
                          value={opcion.valor}
                          checked={activo}
                          onChange={() => setFiltroTipo(opcion.valor)}
                          className="h-4 w-4 accent-acento"
                        />
                        <span>{opcion.etiqueta}</span>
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
                  Buscar actividad o libro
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
                    placeholder="Filtrar por texto…"
                    className="min-h-11 w-full rounded-lg border border-borde bg-superficie pl-9 pr-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
                  />
                </div>
              </div>
            </div>
          </search>

          {eventosFiltrados.length === 0 ? (
            <Tarjeta className="py-10 text-center">
              <p className="text-base font-semibold text-texto">
                {analisis.eventos.length === 0
                  ? 'Todavía no hay actividades registradas'
                  : 'No hay eventos que coincidan con este filtro'}
              </p>
              <p className="mt-1 text-sm text-texto-secundario">
                {analisis.eventos.length === 0
                  ? 'Completá una misión, realizá una expedición o registrá una lectura para ver tu recorrido acá.'
                  : 'Probá seleccionando «Todas» o cambiando el texto buscado.'}
              </p>
            </Tarjeta>
          ) : (
            <ol className="space-y-3" aria-label="Línea de tiempo de actividades">
              {eventosFiltrados.map((evento) => (
                <li key={evento.id}>
                  <Tarjeta className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Insignia tono={evento.tonoTipo}>
                          {evento.etiquetaTipo}
                        </Insignia>
                        <Insignia tono="neutro">
                          {evento.estadoEtiqueta}
                        </Insignia>
                      </div>
                      <time
                        dateTime={evento.fechaISO}
                        className="text-xs font-medium tabular-nums text-texto-secundario"
                      >
                        {formatearFechaHistorial(evento.fechaISO)}
                      </time>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h3 className="min-w-0 break-words text-base font-semibold text-texto">
                        {evento.titulo}
                      </h3>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-texto-secundario tabular-nums">
                        {evento.duracionMin !== undefined ? (
                          <span>
                            Duración:{' '}
                            {formatearDuracionMinutos(evento.duracionMin)}
                          </span>
                        ) : null}
                        {evento.subtitulo ? <span>{evento.subtitulo}</span> : null}
                      </div>
                    </div>

                    {evento.recompensas.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 border-t border-borde pt-2.5">
                        {evento.recompensas.map((recompensa) => (
                          <span
                            key={recompensa}
                            className="rounded-md bg-superficie-alt px-2 py-0.5 text-xs font-medium tabular-nums text-texto"
                          >
                            {recompensa}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {evento.reflexion ? (
                      <details className="group rounded-lg border border-borde bg-superficie-alt/40">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-texto-secundario">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            Ver reflexión privada
                          </span>
                          <ChevronDown
                            className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="min-w-0 break-words border-t border-borde px-3 py-2.5 text-sm text-texto">
                          {evento.reflexion}
                        </p>
                      </details>
                    ) : null}
                  </Tarjeta>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {datos !== undefined ? (
        <Tarjeta className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie-alt">
                <UserRoundPen
                  className="h-5 w-5 text-acento"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-texto">
                  Protagonista
                </h2>
                <p className="text-sm text-texto-secundario">
                  Nombre actual:{' '}
                  <strong className="font-semibold text-texto">
                    {datos.estadoJugador?.nombreJugador?.trim() ||
                      `Sin configurar (se usa ${RESPALDO_NOMBRE_JUGADOR})`}
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDialogoNombreAbierto(true)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-semibold text-texto hover:border-acento"
            >
              <UserRoundPen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {datos.estadoJugador?.nombreJugador?.trim()
                  ? 'Cambiar nombre'
                  : 'Configurar nombre'}
              </span>
            </button>
          </div>
        </Tarjeta>
      ) : null}

      <details className="group rounded-xl border border-borde bg-superficie">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-texto select-none hover:bg-superficie-alt">
          <span className="inline-flex items-center gap-2">
            <Database
              className="h-4 w-4 shrink-0 text-acento"
              aria-hidden="true"
            />
            Respaldo y restauración de datos (JSON)
          </span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-texto-secundario transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-4 border-t border-borde p-4">
          <p className="text-sm text-texto-secundario">
            Todos tus datos se guardan únicamente en este dispositivo. Exportá
            una copia JSON periódica o restaurá un respaldo previo cuando lo
            necesites.
          </p>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <button
              type="button"
              onClick={manejarExportarRespaldo}
              disabled={exportandoRespaldo || importandoRespaldo}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-95 disabled:opacity-60"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {exportandoRespaldo
                  ? 'Exportando…'
                  : 'Exportar respaldo JSON'}
              </span>
            </button>

            <div className="flex-1 space-y-1.5">
              <label
                htmlFor={idArchivoRespaldo}
                className="block text-sm font-medium text-texto"
              >
                Importar respaldo JSON
              </label>
              <input
                id={idArchivoRespaldo}
                type="file"
                accept="application/json,.json"
                disabled={leyendoRespaldo || importandoRespaldo}
                onChange={manejarSeleccionArchivoRespaldo}
                className="block min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto file:mr-3 file:rounded-md file:border-0 file:bg-superficie-alt file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-texto disabled:opacity-60"
              />
            </div>
          </div>

          {leyendoRespaldo ? (
            <p className="text-sm text-texto-secundario" role="status">
              Validando archivo de respaldo…
            </p>
          ) : null}

          {estadoRespaldo ? (
            <p
              role="status"
              className="rounded-lg border border-restauracion/40 bg-superficie-alt px-3 py-2 text-sm text-texto"
            >
              {estadoRespaldo}
            </p>
          ) : null}

          {errorRespaldo ? (
            <p
              role="alert"
              className="rounded-lg border border-red-700/40 bg-superficie-alt px-3 py-2 text-sm font-medium text-red-700 dark:border-red-400/40 dark:text-red-400"
            >
              {errorRespaldo}
            </p>
          ) : null}
        </div>
      </details>

      {respaldoPendiente ? (
        <DialogoModal
          key={respaldoPendiente.nombreArchivo}
          abierto={Boolean(respaldoPendiente)}
          titulo="Confirmar restauración de datos"
          descripcion="Esta acción reemplazará todos los datos guardados actualmente en este dispositivo."
          onCerrar={() => {
            if (!importandoRespaldo) {
              setRespaldoPendiente(null);
            }
          }}
        >
          <div className="space-y-4">
            <p className="text-sm text-texto-secundario">
              Se importará el respaldo{' '}
              <strong className="text-texto">
                «{respaldoPendiente.nombreArchivo}»
              </strong>{' '}
              (
              <span className="tabular-nums">
                {respaldoPendiente.respaldo.datos.misiones.length} misiones,{' '}
                {respaldoPendiente.respaldo.datos.expediciones.length}{' '}
                expediciones, {respaldoPendiente.respaldo.datos.libros.length}{' '}
                libros
              </span>
              ). Si querés conservar el estado actual, cancelá y exportá un
              respaldo primero.
            </p>

            <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
              <button
                type="button"
                autoFocus
                disabled={importandoRespaldo}
                onClick={() => setRespaldoPendiente(null)}
                className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-semibold text-texto hover:border-acento disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importandoRespaldo}
                onClick={manejarConfirmarImportacion}
                className="min-h-11 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {importandoRespaldo
                  ? 'Restaurando…'
                  : 'Reemplazar datos'}
              </button>
            </div>
          </div>
        </DialogoModal>
      ) : null}
      <DialogoNombreJugador
        abierto={dialogoNombreAbierto}
        modo="edicion"
        nombreActual={datos?.estadoJugador?.nombreJugador}
        onCerrar={() => setDialogoNombreAbierto(false)}
        onGuardado={(nombreLimpio) => {
          mostrarAviso({
            titulo: 'Nombre actualizado',
            detalle: `Ahora tus compañeros te llamarán ${nombreLimpio}.`,
            tono: 'exito',
          });
        }}
      />
    </section>
  );
}
