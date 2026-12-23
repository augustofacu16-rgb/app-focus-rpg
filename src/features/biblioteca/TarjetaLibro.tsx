import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { formatearFechaDDMMAAAA } from '../../domain/fechas';
import type { Libro, RegistroLectura } from '../../domain/tipos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import {
  formatearFechaLocalCorta,
  ordenarSesionesPorReciente,
} from './portadas';

interface PropiedadesTarjetaLibro {
  libro: Libro;
  sesiones: RegistroLectura[];
  onRegistrarLectura: (libro: Libro) => void;
  onEditarLibro: (libro: Libro) => void;
  onCompletarLibro: (libro: Libro) => void;
  onEliminarLibro: (libro: Libro) => void;
  onEditarSesion: (libro: Libro, sesion: RegistroLectura) => void;
  onEliminarSesion: (libro: Libro, sesion: RegistroLectura) => void;
}

/** Tarjeta de un libro con portada, progreso, acciones y sesiones previas (`[P51]`). */
export function TarjetaLibro({
  libro,
  sesiones,
  onRegistrarLectura,
  onEditarLibro,
  onCompletarLibro,
  onEliminarLibro,
  onEditarSesion,
  onEliminarSesion,
}: PropiedadesTarjetaLibro) {
  const [portadaFallida, setPortadaFallida] = useState<string | null>(null);
  const sesionesOrdenadas = ordenarSesionesPorReciente(sesiones);
  const minutosLibro = sesiones.reduce((acum, s) => acum + s.minutos, 0);
  const mostrarImagenPortada =
    Boolean(libro.portada) && portadaFallida !== libro.portada;

  return (
    <Tarjeta className="flex flex-col gap-4">
      <div className="flex gap-4">
        <div className="flex aspect-[2/3] w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-alt sm:w-24">
          {mostrarImagenPortada ? (
            <img
              src={libro.portada}
              alt={`Portada de ${libro.titulo}`}
              className="h-full w-full object-cover"
              onError={() => setPortadaFallida(libro.portada ?? null)}
            />
          ) : (
            <BookOpen
              className="h-7 w-7 text-texto-secundario"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="min-w-0 break-words text-base font-semibold leading-snug text-texto sm:text-lg">
                {libro.titulo}
              </h3>
              {libro.autor ? (
                <p className="min-w-0 break-words text-sm text-texto-secundario">
                  {libro.autor}
                </p>
              ) : null}
            </div>
            <Insignia
              tono={libro.estado === 'completado' ? 'restauracion' : 'acento'}
            >
              {libro.estado === 'completado' ? 'Completado' : 'En lectura'}
            </Insignia>
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-texto-secundario tabular-nums">
            {libro.capituloActual ? (
              <span className="min-w-0 break-words">
                Capítulo: {libro.capituloActual}
              </span>
            ) : null}
            {libro.paginasTotales === undefined && libro.paginaActual > 0 ? (
              <span>Página actual: {libro.paginaActual}</span>
            ) : null}
            <span>
              {minutosLibro} min registrados ({sesiones.length}{' '}
              {sesiones.length === 1 ? 'sesión' : 'sesiones'})
            </span>
          </div>

          {libro.paginasTotales !== undefined && libro.paginasTotales > 0 ? (
            <BarraProgreso
              valor={libro.paginaActual}
              maximo={libro.paginasTotales}
              etiqueta="Avance de lectura"
              variante="restauracion"
              detalle={`${libro.paginaActual} / ${libro.paginasTotales} págs.`}
            />
          ) : null}

          {libro.estado === 'completado' && libro.notaFinal ? (
            <div className="min-w-0 break-words rounded-lg border border-borde bg-superficie-alt/70 px-3 py-2 text-sm text-texto">
              <span className="font-medium text-texto-secundario">
                Nota final:{' '}
              </span>
              {libro.notaFinal}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-borde pt-3">
        <button
          type="button"
          onClick={() => onRegistrarLectura(libro)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-3.5 py-2 text-sm font-semibold text-acento-texto hover:opacity-95"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Registrar lectura
        </button>

        {libro.estado === 'leyendo' ? (
          <button
            type="button"
            onClick={() => onCompletarLibro(libro)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-restauracion/50 bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-restauracion"
          >
            <CheckCircle2
              className="h-4 w-4 text-restauracion"
              aria-hidden="true"
            />
            Completar
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onEditarLibro(libro)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Editar
        </button>

        <button
          type="button"
          onClick={() => onEliminarLibro(libro)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-red-700 hover:border-red-700 dark:text-red-400 dark:hover:border-red-400"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Eliminar
        </button>
      </div>

      <details className="group rounded-lg border border-borde bg-superficie-alt/40">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium text-texto">
          <span>
            Sesiones de lectura previas ({sesionesOrdenadas.length})
          </span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-texto-secundario transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="border-t border-borde p-3">
          {sesionesOrdenadas.length === 0 ? (
            <p className="text-sm text-texto-secundario">
              Todavía no registraste sesiones para este libro.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {sesionesOrdenadas.map((sesion) => (
                <li
                  key={sesion.id}
                  className="space-y-2 rounded-lg border border-borde bg-superficie p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 text-sm">
                      <p className="font-medium tabular-nums text-texto">
                        {formatearFechaLocalCorta(sesion.fecha)} ·{' '}
                        {sesion.minutos} min · {sesion.paginasLeidas}{' '}
                        {sesion.paginasLeidas === 1 ? 'página' : 'páginas'}
                      </p>
                      {sesion.capitulo ? (
                        <p className="min-w-0 break-words text-xs text-texto-secundario">
                          Capítulo: {sesion.capitulo}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditarSesion(libro, sesion)}
                        aria-label={`Editar sesión del ${formatearFechaDDMMAAAA(sesion.fecha) || sesion.fecha}`}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-borde bg-superficie-alt px-3 py-1.5 text-xs font-medium text-texto hover:border-acento"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onEliminarSesion(libro, sesion)}
                        aria-label={`Eliminar sesión del ${formatearFechaDDMMAAAA(sesion.fecha) || sesion.fecha}`}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-borde bg-superficie-alt px-3 py-1.5 text-xs font-medium text-red-700 hover:border-red-700 dark:text-red-400 dark:hover:border-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Eliminar
                      </button>
                    </div>
                  </div>
                  {sesion.reflexion ? (
                    <p className="flex min-w-0 items-start gap-1.5 rounded-md bg-superficie-alt/70 px-2.5 py-2 text-sm text-texto-secundario">
                      <Lock
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 break-words">
                        {sesion.reflexion}
                      </span>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </Tarjeta>
  );
}
