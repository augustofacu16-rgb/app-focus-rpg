import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Download,
  ListTodo,
  Sparkles,
  Timer,
  Upload,
  Users,
} from 'lucide-react';
import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import dialogos from '../../content/dialogos.json';
import edificiosContenido from '../../content/edificios.json';
import personajesContenido from '../../content/personajes.json';
import { db, inicializarBaseDatos } from '../../db/baseDatos';
import {
  marcarEventosVistos,
  registrarBienvenidaDiaria,
} from '../../db/operaciones';
import {
  descargarRespaldo,
  importarRespaldo,
  leerArchivoRespaldo,
} from '../../db/respaldo';
import { calcularEstadoBiblioteca } from '../../domain/biblioteca';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import {
  calcularXpRequeridaNivel,
  obtenerProgresoVinculo,
} from '../../domain/progresion';
import type { Personaje, Respaldo } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { IndicadorRecurso } from '../../ui/componentes/IndicadorRecurso';
import { Insignia } from '../../ui/componentes/Insignia';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import {
  CajaDialogo,
  type LineaDialogo,
} from '../../ui/contenedores/CajaDialogo';
import {
  ContenedorEscena,
  type ZonaInteractivaEscena,
} from '../../ui/contenedores/ContenedorEscena';
import { ContenedorPersonaje } from '../../ui/contenedores/ContenedorPersonaje';

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

const ORDEN_PERSONAJES: Record<string, number> = {
  guia: 0,
  aventurera: 1,
  bibliotecaria: 2,
};

const ETAPA_BIBLIOTECA: Record<string, string> = {
  danada: '1/3',
  parcial: '2/3',
  recuperada: '3/3',
};

const EXPRESION_BIENVENIDA: Record<string, string> = {
  guia: 'feliz',
  aventurera: 'concentrada',
  bibliotecaria: 'neutral',
};

const ZONAS_PUEBLO: readonly ZonaInteractivaEscena[] = [
  {
    id: 'zona-misiones',
    etiqueta: 'Misiones',
    destinoHref: '#/misiones',
    xPorcentaje: 24,
    yPorcentaje: 32,
    detalle: 'Planificá y completá tus objetivos diarios',
  },
  {
    id: 'zona-expedicion',
    etiqueta: 'Expedición',
    destinoHref: '#/expedicion',
    xPorcentaje: 76,
    yPorcentaje: 32,
    detalle: 'Iniciá una sesión de enfoque cronometrada',
  },
  {
    id: 'zona-biblioteca',
    etiqueta: 'Biblioteca',
    destinoHref: '#/biblioteca',
    xPorcentaje: 24,
    yPorcentaje: 72,
    detalle: 'Registrá tus lecturas y restaurá el edificio',
  },
  {
    id: 'zona-aventureros',
    etiqueta: 'Aventureros',
    destinoHref: '#/aventureros',
    xPorcentaje: 76,
    yPorcentaje: 72,
    detalle: 'Revisá la experiencia y el vínculo de tu equipo',
  },
];

interface AvisoEvento {
  id: string;
  titulo: string;
  detalle: string;
}

function ordenarPersonajes(lista: Personaje[]): Personaje[] {
  return lista.toSorted(
    (a, b) =>
      (ORDEN_PERSONAJES[a.id] ?? 99) - (ORDEN_PERSONAJES[b.id] ?? 99) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );
}

function obtenerExpresionPersonaje(pj: Personaje): string {
  if (pj.nivel >= 2) {
    return 'orgullosa';
  }
  if (pj.nivelVinculo >= 1) {
    return 'feliz';
  }
  return 'neutral';
}

/** Vista principal de resumen del pueblo, bienvenida diaria, progreso y respaldo local. */
export function VistaPueblo() {
  const biblioteca = useLiveQuery(() => db.edificios.get('biblioteca'));
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const recursos = useLiveQuery(() => db.recursos.get('principal'));
  const estadoJugador = useLiveQuery(() => db.estadoJugador.get('principal'));
  const misiones = useLiveQuery(() => db.misiones.toArray());
  const { mostrarAviso } = useAvisos();

  const [mensajeEstado, setMensajeEstado] = useState<string | null>(null);
  const [errorRespaldo, setErrorRespaldo] = useState<string | null>(null);
  const [respaldoPendiente, setRespaldoPendiente] = useState<{
    respaldo: Respaldo;
    nombreArchivo: string;
  } | null>(null);
  const [procesandoRespaldo, setProcesandoRespaldo] = useState(false);
  const refInputArchivo = useRef<HTMLInputElement>(null);

  const hoyISO = obtenerFechaLocalISO();

  const cargando =
    biblioteca === undefined ||
    personajes === undefined ||
    recursos === undefined ||
    estadoJugador === undefined ||
    misiones === undefined;

  const definicionBiblioteca = edificiosContenido.find(
    (edificio) => edificio.id === 'biblioteca',
  );
  const estadoActual = biblioteca?.estadoVisual ?? 'danada';
  const infoEstado = definicionBiblioteca?.estados[estadoActual];

  const progresoBiblioteca = useMemo(
    () =>
      calcularEstadoBiblioteca(
        biblioteca?.minutosTotales ?? 0,
        biblioteca?.librosCompletados ?? 0,
      ),
    [biblioteca?.minutosTotales, biblioteca?.librosCompletados],
  );

  const personajesOrdenados = useMemo(
    () => (personajes ? ordenarPersonajes(personajes) : []),
    [personajes],
  );

  const lineasBienvenida = useMemo<LineaDialogo[]>(() => {
    return dialogos.bienvenida.map((linea) => {
      const def = personajesContenido.find(
        (pj) => pj.id === linea.personajeId,
      );
      return {
        hablante: def?.nombre ?? linea.personajeId,
        texto: linea.texto,
        rol: def ? (ETIQUETAS_ROL[def.rol] ?? def.rol) : undefined,
        expresion: EXPRESION_BIENVENIDA[linea.personajeId] ?? 'neutral',
      };
    });
  }, []);

  const etapaBiblioteca = ETAPA_BIBLIOTECA[estadoActual] ?? '1/3';

  const mostrarBienvenidaDiaria =
    estadoJugador !== undefined &&
    estadoJugador?.ultimaBienvenidaFecha !== hoyISO;

  const resumenMisionesHoy = useMemo(() => {
    if (!misiones) {
      return { pendientes: 0, completadas: 0, pospuestas: 0 };
    }
    let pendientes = 0;
    let completadas = 0;
    let pospuestas = 0;

    for (const mision of misiones) {
      if (mision.estado === 'pendiente' && mision.fecha <= hoyISO) {
        pendientes += 1;
      } else if (mision.estado === 'pospuesta') {
        pospuestas += 1;
      } else if (mision.estado === 'completada') {
        const fechaCierre = mision.completadaEn
          ? obtenerFechaLocalISO(new Date(mision.completadaEn))
          : mision.fecha;
        if (fechaCierre === hoyISO) {
          completadas += 1;
        }
      }
    }

    return { pendientes, completadas, pospuestas };
  }, [misiones, hoyISO]);

  const avisosPendientes = useMemo<AvisoEvento[]>(() => {
    const vistos = new Set(estadoJugador?.eventosVistosIds ?? []);
    const lista: AvisoEvento[] = [];

    if (estadoActual === 'parcial') {
      const id = 'biblioteca-parcial';
      if (!vistos.has(id)) {
        lista.push({
          id,
          titulo: 'Biblioteca parcialmente restaurada',
          detalle:
            'Tus lecturas devolvieron la luz a las primeras estanterías.',
        });
      }
    } else if (estadoActual === 'recuperada') {
      const id = 'biblioteca-recuperada';
      if (!vistos.has(id)) {
        lista.push({
          id,
          titulo: 'Biblioteca recuperada',
          detalle:
            'El edificio alcanzó su restauración completa gracias a tu constancia.',
        });
      }
    }

    for (const pj of personajesOrdenados) {
      if (pj.nivel >= 2) {
        const id = `nivel-${pj.id}-${pj.nivel}`;
        if (!vistos.has(id)) {
          lista.push({
            id,
            titulo: `${pj.nombre} alcanzó el nivel ${pj.nivel}`,
            detalle: 'Su experiencia continúa creciendo con tus objetivos.',
          });
        }
      }
      if (pj.nivelVinculo >= 1) {
        const id = `vinculo-${pj.id}-${pj.nivelVinculo}`;
        if (!vistos.has(id)) {
          lista.push({
            id,
            titulo: `Nuevo nivel de vínculo con ${pj.nombre}`,
            detalle: `Ahora comparten el nivel afectivo ${pj.nivelVinculo}.`,
          });
        }
      }
    }

    return lista;
  }, [estadoJugador?.eventosVistosIds, estadoActual, personajesOrdenados]);

  async function manejarPlanificarMisiones() {
    try {
      await registrarBienvenidaDiaria(hoyISO);
      mostrarAviso({
        titulo: 'Bienvenida registrada',
        detalle: '¡Éxitos planificando tus misiones de hoy!',
        tono: 'info',
      });
      window.location.hash = '#/misiones';
    } catch (error) {
      mostrarAviso({
        titulo: 'Error al registrar bienvenida',
        detalle:
          error instanceof Error
            ? error.message
            : 'No se pudo guardar la bienvenida diaria.',
        tono: 'error',
      });
    }
  }

  async function manejarContinuarEnPueblo() {
    try {
      await registrarBienvenidaDiaria(hoyISO);
      const mensaje = 'Bienvenida diaria registrada. ¡Buen enfoque hoy!';
      setMensajeEstado(mensaje);
      mostrarAviso({
        titulo: '¡Buen comienzo!',
        detalle: mensaje,
        tono: 'info',
      });
    } catch (error) {
      mostrarAviso({
        titulo: 'Error al registrar bienvenida',
        detalle:
          error instanceof Error
            ? error.message
            : 'No se pudo guardar la bienvenida diaria.',
        tono: 'error',
      });
    }
  }

  async function manejarDescartarAvisos() {
    try {
      await marcarEventosVistos(avisosPendientes.map((aviso) => aviso.id));
      const mensaje = 'Avisos marcados como leídos.';
      setMensajeEstado(mensaje);
      mostrarAviso({
        titulo: 'Progreso actualizado',
        detalle: mensaje,
        tono: 'info',
      });
    } catch (error) {
      mostrarAviso({
        titulo: 'Error al actualizar avisos',
        detalle:
          error instanceof Error
            ? error.message
            : 'No se pudieron marcar los avisos como vistos.',
        tono: 'error',
      });
    }
  }

  async function manejarExportarRespaldo() {
    setErrorRespaldo(null);
    setMensajeEstado(null);
    setProcesandoRespaldo(true);
    try {
      await descargarRespaldo();
      const mensaje = 'Respaldo JSON exportado correctamente.';
      setMensajeEstado(mensaje);
      mostrarAviso({
        titulo: 'Respaldo exportado',
        detalle: mensaje,
        tono: 'exito',
      });
    } catch (error) {
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No se pudo exportar el respaldo JSON.';
      setErrorRespaldo(mensaje);
      mostrarAviso({
        titulo: 'Error al exportar',
        detalle: mensaje,
        tono: 'alerta',
      });
    } finally {
      setProcesandoRespaldo(false);
    }
  }

  async function manejarSeleccionArchivo(
    evento: ChangeEvent<HTMLInputElement>,
  ) {
    const archivo = evento.target.files?.[0];
    if (!archivo) {
      return;
    }

    setErrorRespaldo(null);
    setMensajeEstado(null);

    try {
      const respaldo = await leerArchivoRespaldo(archivo);
      setRespaldoPendiente({ respaldo, nombreArchivo: archivo.name });
    } catch (error) {
      setErrorRespaldo(
        error instanceof Error
          ? error.message
          : 'El archivo seleccionado no es un respaldo válido.',
      );
      if (refInputArchivo.current) {
        refInputArchivo.current.value = '';
      }
    }
  }

  function cancelarImportacion() {
    setRespaldoPendiente(null);
    if (refInputArchivo.current) {
      refInputArchivo.current.value = '';
    }
  }

  async function confirmarImportacion() {
    if (!respaldoPendiente) {
      return;
    }
    const { respaldo, nombreArchivo } = respaldoPendiente;
    setProcesandoRespaldo(true);
    setErrorRespaldo(null);
    try {
      await importarRespaldo(respaldo);
      await inicializarBaseDatos();
      setRespaldoPendiente(null);
      if (refInputArchivo.current) {
        refInputArchivo.current.value = '';
      }
      const mensaje = `Respaldo "${nombreArchivo}" importado correctamente.`;
      setMensajeEstado(mensaje);
      mostrarAviso({
        titulo: 'Respaldo importado',
        detalle: mensaje,
        tono: 'exito',
      });
    } catch (error) {
      setRespaldoPendiente(null);
      const mensaje =
        error instanceof Error
          ? error.message
          : 'No se pudo importar el respaldo seleccionado.';
      setErrorRespaldo(mensaje);
      mostrarAviso({
        titulo: 'Error al importar',
        detalle: mensaje,
        tono: 'alerta',
      });
    } finally {
      setProcesandoRespaldo(false);
    }
  }

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Pueblo — Resumen"
        descripcion="Estado general de tus recursos, la biblioteca, tu equipo y el respaldo local."
      />

      {mensajeEstado ? (
        <div
          role="status"
          className="rounded-xl border border-restauracion/40 bg-superficie p-4 text-sm font-medium text-texto"
        >
          {mensajeEstado}
        </div>
      ) : null}

      {cargando ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando…
          </p>
        </Tarjeta>
      ) : (
        <>
          {mostrarBienvenidaDiaria && lineasBienvenida.length > 0 ? (
            <Tarjeta className="space-y-4 border-acento bg-superficie-alt">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-texto">
                  Saludo diario del pueblo
                </h2>
                <Insignia tono="acento">Primera sesión de hoy</Insignia>
              </div>
              <CajaDialogo
                lineas={lineasBienvenida}
                tituloResumen="Saludo diario del pueblo"
                onFinalizar={() => void manejarContinuarEnPueblo()}
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void manejarPlanificarMisiones()}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90"
                >
                  <ListTodo className="h-4 w-4" aria-hidden="true" />
                  Planificar misiones
                </button>
                <button
                  type="button"
                  onClick={() => void manejarContinuarEnPueblo()}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie px-4 py-2 text-sm font-medium text-texto hover:border-acento"
                >
                  Continuar en el pueblo
                </button>
              </div>
            </Tarjeta>
          ) : null}

          {avisosPendientes.length > 0 ? (
            <Tarjeta className="space-y-3 border-xp/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-semibold text-texto">
                  <Sparkles className="h-4 w-4 text-acento" aria-hidden="true" />
                  Novedades de tu progreso
                </h2>
                <button
                  type="button"
                  onClick={() => void manejarDescartarAvisos()}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-3 py-1.5 text-sm font-medium text-texto hover:border-acento"
                >
                  Marcar como visto
                </button>
              </div>
              <ul className="space-y-2 text-sm">
                {avisosPendientes.map((aviso) => (
                  <li
                    key={aviso.id}
                    className="rounded-lg border border-borde bg-superficie-alt p-3"
                  >
                    <p className="font-semibold text-texto">{aviso.titulo}</p>
                    <p className="text-texto-secundario">{aviso.detalle}</p>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <IndicadorRecurso
              tipo="monedas"
              etiqueta="Monedas"
              valor={recursos?.monedas ?? 0}
            />
            <IndicadorRecurso
              tipo="materiales"
              etiqueta="Materiales"
              valor={recursos?.materiales ?? 0}
            />
            <IndicadorRecurso
              tipo="xp"
              etiqueta="Misiones de hoy"
              valor={`${resumenMisionesHoy.completadas} / ${resumenMisionesHoy.completadas + resumenMisionesHoy.pendientes}`}
              subtexto={
                (resumenMisionesHoy.pendientes === 1
                  ? '1 pendiente'
                  : `${resumenMisionesHoy.pendientes} pendientes`) +
                (resumenMisionesHoy.pospuestas > 0
                  ? ` · ${resumenMisionesHoy.pospuestas} pospuesta(s)`
                  : '')
              }
            />
            <IndicadorRecurso
              tipo="restauracion"
              etiqueta="Biblioteca"
              valor={progresoBiblioteca.porcentajeProgreso}
              sufijo="%"
              subtexto={`${infoEstado?.etiqueta ?? estadoActual} (${etapaBiblioteca})`}
            />
          </div>

          <ContenedorEscena
            titulo="Pueblo"
            estadoTexto={`Biblioteca: ${infoEstado?.etiqueta ?? estadoActual}`}
            fondo="pueblo_principal.webp"
            etapa={etapaBiblioteca}
            zonasInteractivas={ZONAS_PUEBLO}
          />

          <Tarjeta className="space-y-3">
            <h2 className="text-base font-semibold text-texto">
              Accesos rápidos
            </h2>
            <div className="flex flex-wrap gap-3">
              <a
                href="#/misiones"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
              >
                <ListTodo className="h-4 w-4" aria-hidden="true" />
                Ir a Misiones
              </a>
              <a
                href="#/expedicion"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
              >
                <Timer className="h-4 w-4" aria-hidden="true" />
                Iniciar expedición
              </a>
              <a
                href="#/biblioteca"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Abrir Biblioteca
              </a>
              <a
                href="#/aventureros"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                Ver Aventureros
              </a>
            </div>
          </Tarjeta>

          {!mostrarBienvenidaDiaria && lineasBienvenida.length > 0 ? (
            <details className="rounded-xl border border-borde bg-superficie p-4">
              <summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-texto">
                Ver saludo diario del pueblo
              </summary>
              <div className="mt-3">
                <CajaDialogo
                  lineas={lineasBienvenida}
                  tituloResumen="Guion de bienvenida del pueblo"
                />
              </div>
            </details>
          ) : null}

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-texto">Aventureros</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {personajesOrdenados.map((pj) => {
                const sprite = personajesContenido.find(
                  (def) => def.id === pj.id,
                )?.sprite;
                const xpSiguiente = calcularXpRequeridaNivel(pj.nivel);
                const progresoVinculo = obtenerProgresoVinculo(
                  pj.puntosVinculo,
                );

                return (
                  <ContenedorPersonaje
                    key={pj.id}
                    nombre={pj.nombre}
                    rol={ETIQUETAS_ROL[pj.rol] ?? pj.rol}
                    sprite={sprite}
                    expresion={obtenerExpresionPersonaje(pj)}
                  >
                    <div className="flex flex-wrap gap-2">
                      <Insignia tono="xp">Nivel {pj.nivel}</Insignia>
                      <Insignia tono="vinculo">
                        Vínculo {progresoVinculo.nivelVinculo}
                      </Insignia>
                    </div>
                    <BarraProgreso
                      etiqueta="XP"
                      valor={pj.xp}
                      maximo={xpSiguiente}
                      variante="xp"
                    />
                    <BarraProgreso
                      etiqueta="Vínculo"
                      valor={progresoVinculo.puntosEnNivelActual}
                      maximo={progresoVinculo.puntosPorNivel}
                      variante="vinculo"
                      detalle={`${progresoVinculo.puntosEnNivelActual} / ${progresoVinculo.puntosPorNivel}`}
                    />
                  </ContenedorPersonaje>
                );
              })}
            </div>
          </div>

          <Tarjeta className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-texto">
                Respaldo local JSON
              </h2>
              <p className="text-sm text-texto-secundario">
                Tus datos se guardan únicamente en este navegador. Exportá una
                copia periódica o importá un respaldo previo para restaurar tu
                progreso.
              </p>
            </div>

            {errorRespaldo ? (
              <p
                role="alert"
                className="rounded-lg border border-vinculo/50 bg-superficie-alt p-3 text-sm font-medium text-texto"
              >
                {errorRespaldo}
              </p>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <button
                type="button"
                disabled={procesandoRespaldo}
                onClick={() => void manejarExportarRespaldo()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90 disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Exportar respaldo JSON
              </button>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="input-importar-respaldo"
                  className="text-sm font-medium text-texto"
                >
                  Importar respaldo JSON
                </label>
                <div className="flex items-center gap-2">
                  <Upload
                    className="h-4 w-4 shrink-0 text-texto-secundario"
                    aria-hidden="true"
                  />
                  <input
                    ref={refInputArchivo}
                    id="input-importar-respaldo"
                    type="file"
                    accept="application/json,.json"
                    disabled={procesandoRespaldo}
                    onChange={(evento) => void manejarSeleccionArchivo(evento)}
                    className="min-h-11 max-w-full rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-base text-texto file:mr-3 file:rounded-md file:border-0 file:bg-superficie file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-texto"
                  />
                </div>
              </div>
            </div>
          </Tarjeta>
        </>
      )}

      <DialogoModal
        abierto={respaldoPendiente !== null}
        titulo="Confirmar importación de respaldo"
        descripcion="Esta acción reemplazará todos los datos guardados actualmente en este navegador."
        onCerrar={cancelarImportacion}
      >
        <div className="space-y-4">
          <p className="text-sm text-texto">
            Archivo seleccionado:{' '}
            <strong className="font-semibold">
              {respaldoPendiente?.nombreArchivo}
            </strong>
          </p>
          <p className="text-sm text-texto-secundario">
            Si deseás conservar tu progreso actual, cancelá y exportá primero un
            respaldo JSON.
          </p>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              autoFocus
              onClick={cancelarImportacion}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={procesandoRespaldo}
              onClick={() => void confirmarImportacion()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-vinculo px-4 py-2 text-sm font-semibold text-acento-texto hover:opacity-90 disabled:opacity-60"
            >
              Reemplazar datos
            </button>
          </div>
        </div>
      </DialogoModal>
    </section>
  );
}
