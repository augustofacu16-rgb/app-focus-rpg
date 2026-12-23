import { Lock, Sparkles } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import balance from '../../content/balance.json';
import { obtenerFechaLocalISO } from '../../domain/fechas';
import type { Libro, RegistroLectura } from '../../domain/tipos';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { SelectorPortada } from './SelectorPortada';
import { PORTADAS_BASE, esUrlPortadaValida } from './portadas';

export interface DatosFormularioLibro {
  titulo: string;
  autor?: string;
  paginasTotales?: number;
  paginaActual?: number;
  capituloActual?: string;
  portada?: string;
  notaFinal?: string;
}

interface PropiedadesDialogoFormularioLibro {
  abierto: boolean;
  libroEditar: Libro | null;
  onCerrar: () => void;
  onGuardar: (datos: DatosFormularioLibro) => Promise<void>;
}

/** Modal accesible para dar de alta o editar manualmente un libro (OPEN-11). */
export function DialogoFormularioLibro({
  abierto,
  libroEditar,
  onCerrar,
  onGuardar,
}: PropiedadesDialogoFormularioLibro) {
  const esEdicion = libroEditar !== null;
  const idTitulo = useId();
  const idAutor = useId();
  const idPaginasTotales = useId();
  const idPaginaActual = useId();
  const idCapitulo = useId();
  const idNotaFinal = useId();

  const [titulo, setTitulo] = useState(libroEditar?.titulo ?? '');
  const [autor, setAutor] = useState(libroEditar?.autor ?? '');
  const [paginasTotales, setPaginasTotales] = useState(
    libroEditar?.paginasTotales !== undefined
      ? String(libroEditar.paginasTotales)
      : '',
  );
  const [paginaActual, setPaginaActual] = useState(
    String(libroEditar?.paginaActual ?? 0),
  );
  const [capituloActual, setCapituloActual] = useState(
    libroEditar?.capituloActual ?? '',
  );
  const [portada, setPortada] = useState(
    libroEditar?.portada ?? (esEdicion ? '' : PORTADAS_BASE[0].dataUrl),
  );
  const [notaFinal, setNotaFinal] = useState(libroEditar?.notaFinal ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);

    const tituloLimpio = titulo.trim();
    if (!tituloLimpio) {
      setError('El título del libro es obligatorio.');
      return;
    }

    let paginasTotalesNum: number | undefined;
    if (paginasTotales.trim() !== '') {
      const parsed = Number(paginasTotales);
      if (!Number.isInteger(parsed) || parsed < 1) {
        setError('Las páginas totales deben ser un número entero mayor que 0.');
        return;
      }
      paginasTotalesNum = parsed;
    }

    let paginaActualNum: number | undefined;
    if (esEdicion) {
      const parsedActual = Number(paginaActual);
      if (!Number.isInteger(parsedActual) || parsedActual < 0) {
        setError('La página actual debe ser un número entero igual o mayor a 0.');
        return;
      }
      paginaActualNum = parsedActual;
    }

    const portadaLimpia = portada.trim();
    if (!esEdicion && !esUrlPortadaValida(portadaLimpia)) {
      setError(
        'Seleccioná o cargá una portada válida para registrar el libro.',
      );
      return;
    }
    if (esEdicion && portadaLimpia && !esUrlPortadaValida(portadaLimpia)) {
      setError('La portada ingresada no es válida.');
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        titulo: tituloLimpio,
        autor: autor.trim() || undefined,
        paginasTotales: paginasTotalesNum,
        paginaActual: paginaActualNum,
        capituloActual: capituloActual.trim() || undefined,
        portada: portadaLimpia || undefined,
        notaFinal: libroEditar?.estado === 'completado'
          ? notaFinal.trim() || undefined
          : undefined,
      });
      onCerrar();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el libro.',
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <DialogoModal
      abierto={abierto}
      titulo={esEdicion ? 'Editar libro' : 'Agregar libro'}
      descripcion={
        esEdicion
          ? 'Podés ajustar todos los metadatos y la cantidad total de páginas cuando quieras.'
          : 'Cargá los datos de tu lectura manualmente. La portada es obligatoria para identificarla en tu estantería.'
      }
      onCerrar={onCerrar}
      className="w-[min(94vw,40rem)]"
    >
      <form onSubmit={manejarEnvio} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor={idTitulo}
            className="block text-sm font-medium text-texto"
          >
            Título *
          </label>
          <input
            id={idTitulo}
            type="text"
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ej.: El nombre del viento"
            className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={idAutor}
              className="block text-sm font-medium text-texto"
            >
              Autor (opcional)
            </label>
            <input
              id={idAutor}
              type="text"
              value={autor}
              onChange={(e) => setAutor(e.target.value)}
              placeholder="Nombre del autor o autora"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={idCapitulo}
              className="block text-sm font-medium text-texto"
            >
              Capítulo actual (opcional)
            </label>
            <input
              id={idCapitulo}
              type="text"
              value={capituloActual}
              onChange={(e) => setCapituloActual(e.target.value)}
              placeholder="Ej.: Cap. 3"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={idPaginasTotales}
              className="block text-sm font-medium text-texto"
            >
              Páginas totales (opcional)
            </label>
            <input
              id={idPaginasTotales}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={paginasTotales}
              onChange={(e) => setPaginasTotales(e.target.value)}
              placeholder="Ej.: 320"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto placeholder:text-texto-secundario/70"
            />
          </div>

          {esEdicion ? (
            <div className="space-y-1.5">
              <label
                htmlFor={idPaginaActual}
                className="block text-sm font-medium text-texto"
              >
                Página actual
              </label>
              <input
                id={idPaginaActual}
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={paginaActual}
                onChange={(e) => setPaginaActual(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
              />
            </div>
          ) : null}
        </div>

        <SelectorPortada
          valor={portada}
          onCambiar={setPortada}
          obligatoria={!esEdicion}
        />

        {libroEditar?.estado === 'completado' ? (
          <div className="space-y-1.5">
            <label
              htmlFor={idNotaFinal}
              className="block text-sm font-medium text-texto"
            >
              Nota final (opcional)
            </label>
            <textarea
              id={idNotaFinal}
              rows={3}
              value={notaFinal}
              onChange={(e) => setNotaFinal(e.target.value)}
              placeholder="Balance personal o recuerdo que te dejó el libro."
              className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
          </div>
        ) : null}

        {error ? (
          <p className="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={onCerrar}
            className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="min-h-11 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto disabled:opacity-60"
          >
            {guardando
              ? 'Guardando…'
              : esEdicion
                ? 'Guardar cambios'
                : 'Agregar libro'}
          </button>
        </div>
      </form>
    </DialogoModal>
  );
}

export interface DatosFormularioSesion {
  fecha: string;
  minutos: number;
  paginasLeidas: number;
  capitulo?: string;
  reflexion?: string;
}

interface PropiedadesDialogoSesionLectura {
  abierto: boolean;
  tituloLibro: string;
  capituloSugerido?: string;
  sesionEditar?: RegistroLectura | null;
  onCerrar: () => void;
  onGuardar: (datos: DatosFormularioSesion) => Promise<void>;
}

/** Modal para registrar o editar una sesión de lectura (`[P51]`). */
export function DialogoSesionLectura({
  abierto,
  tituloLibro,
  capituloSugerido,
  sesionEditar = null,
  onCerrar,
  onGuardar,
}: PropiedadesDialogoSesionLectura) {
  const esEdicion = sesionEditar !== null;
  const idFecha = useId();
  const idMinutos = useId();
  const idPaginas = useId();
  const idCapitulo = useId();
  const idReflexion = useId();

  const [fecha, setFecha] = useState(
    sesionEditar?.fecha ?? obtenerFechaLocalISO(),
  );
  const [minutos, setMinutos] = useState(
    sesionEditar ? String(sesionEditar.minutos) : '25',
  );
  const [paginasLeidas, setPaginasLeidas] = useState(
    sesionEditar ? String(sesionEditar.paginasLeidas) : '0',
  );
  const [capitulo, setCapitulo] = useState(
    sesionEditar?.capitulo ?? capituloSugerido ?? '',
  );
  const [reflexion, setReflexion] = useState(sesionEditar?.reflexion ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);

    if (!fecha) {
      setError('Indicá la fecha de la sesión.');
      return;
    }

    const minutosNum = Number(minutos);
    if (!Number.isFinite(minutosNum) || minutosNum < 1) {
      setError('Los minutos de lectura deben ser al menos 1.');
      return;
    }

    const paginasNum = Number(paginasLeidas);
    if (!Number.isFinite(paginasNum) || paginasNum < 0) {
      setError('Las páginas leídas no pueden ser negativas.');
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        fecha,
        minutos: Math.round(minutosNum),
        paginasLeidas: Math.round(paginasNum),
        capitulo: capitulo.trim() || undefined,
        reflexion: reflexion.trim() || undefined,
      });
      onCerrar();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la sesión.',
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <DialogoModal
      abierto={abierto}
      titulo={esEdicion ? 'Editar sesión de lectura' : 'Registrar lectura'}
      descripcion={tituloLibro}
      onCerrar={onCerrar}
    >
      <form onSubmit={manejarEnvio} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={idFecha}
              className="block text-sm font-medium text-texto"
            >
              Fecha
            </label>
            <input
              id={idFecha}
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={idMinutos}
              className="block text-sm font-medium text-texto"
            >
              Minutos leídos *
            </label>
            <input
              id={idMinutos}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              required
              value={minutos}
              onChange={(e) => setMinutos(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={idPaginas}
              className="block text-sm font-medium text-texto"
            >
              Páginas leídas
            </label>
            <input
              id={idPaginas}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={paginasLeidas}
              onChange={(e) => setPaginasLeidas(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={idCapitulo}
              className="block text-sm font-medium text-texto"
            >
              Capítulo (opcional)
            </label>
            <input
              id={idCapitulo}
              type="text"
              value={capitulo}
              onChange={(e) => setCapitulo(e.target.value)}
              placeholder="Ej.: Cap. 4"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={idReflexion}
            className="block text-sm font-medium text-texto"
          >
            Reflexión privada (opcional)
          </label>
          <textarea
            id={idReflexion}
            rows={3}
            value={reflexion}
            onChange={(e) => setReflexion(e.target.value)}
            placeholder="Anotá una idea, cita o sensación de esta sesión…"
            className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
          />
          <p className="flex items-center gap-1.5 text-xs text-texto-secundario">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Tu reflexión se guarda únicamente en este dispositivo (sin enviarse
              a servidores).
            </span>
          </p>
        </div>

        {error ? (
          <p className="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={onCerrar}
            className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="min-h-11 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto disabled:opacity-60"
          >
            {guardando
              ? 'Guardando…'
              : esEdicion
                ? 'Guardar cambios'
                : 'Registrar sesión'}
          </button>
        </div>
      </form>
    </DialogoModal>
  );
}

interface PropiedadesDialogoCompletarLibro {
  abierto: boolean;
  libro: Libro;
  onCerrar: () => void;
  onConfirmar: (notaFinal?: string) => Promise<void>;
}

/** Modal para completar un libro explicando la bonificación RN-06. */
export function DialogoCompletarLibro({
  abierto,
  libro,
  onCerrar,
  onConfirmar,
}: PropiedadesDialogoCompletarLibro) {
  const idNota = useId();
  const [notaFinal, setNotaFinal] = useState(libro.notaFinal ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bono = balance.biblioteca.bonificacionLibroCompletado;

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await onConfirmar(notaFinal.trim() || undefined);
      onCerrar();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo completar el libro.',
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <DialogoModal
      abierto={abierto}
      titulo="Completar libro"
      descripcion={libro.titulo}
      onCerrar={onCerrar}
    >
      <form onSubmit={manejarEnvio} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-restauracion/40 bg-superficie-alt p-3.5 text-sm text-texto">
          <Sparkles
            className="mt-0.5 h-5 w-5 shrink-0 text-restauracion"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold">Bonificación por finalizar lectura</p>
            <p className="text-texto-secundario">
              Al completar este libro recibirás{' '}
              <strong className="text-texto">
                +{bono.minutosEquivalentes} min equivalentes
              </strong>{' '}
              para restaurar la Biblioteca y{' '}
              <strong className="text-texto">
                +{bono.puntosVinculoBibliotecaria} pts
              </strong>{' '}
              de vínculo con la Bibliotecaria.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={idNota}
            className="block text-sm font-medium text-texto"
          >
            Nota final (opcional)
          </label>
          <textarea
            id={idNota}
            rows={3}
            value={notaFinal}
            onChange={(e) => setNotaFinal(e.target.value)}
            placeholder="¿Qué te llevás de este libro?"
            className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
          />
        </div>

        {error ? (
          <p className="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={onCerrar}
            className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-medium text-texto hover:border-acento"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="min-h-11 rounded-lg bg-restauracion px-4 py-2 text-sm font-semibold text-acento-texto disabled:opacity-60"
          >
            {guardando ? 'Completando…' : 'Marcar como completado'}
          </button>
        </div>
      </form>
    </DialogoModal>
  );
}

interface PropiedadesDialogoConfirmarEliminacion {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  etiquetaConfirmar: string;
  onCerrar: () => void;
  onConfirmar: () => Promise<void>;
}

/** Modal destructivo con foco inicial seguro en "Cancelar" (`modern-web-guidance`). */
export function DialogoConfirmarEliminacion({
  abierto,
  titulo,
  mensaje,
  etiquetaConfirmar,
  onCerrar,
  onConfirmar,
}: PropiedadesDialogoConfirmarEliminacion) {
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarConfirmacion() {
    setError(null);
    setEliminando(true);
    try {
      await onConfirmar();
      onCerrar();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo completar la eliminación.',
      );
    } finally {
      setEliminando(false);
    }
  }

  return (
    <DialogoModal
      abierto={abierto}
      titulo={titulo}
      onCerrar={onCerrar}
    >
      <div className="space-y-4">
        <p className="text-sm text-texto-secundario">{mensaje}</p>

        {error ? (
          <p className="text-sm font-medium text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            autoFocus
            onClick={onCerrar}
            className="min-h-11 rounded-lg border border-borde bg-superficie-alt px-4 py-2 text-sm font-semibold text-texto hover:border-acento"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={eliminando}
            onClick={manejarConfirmacion}
            className="min-h-11 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
          >
            {eliminando ? 'Eliminando…' : etiquetaConfirmar}
          </button>
        </div>
      </div>
    </DialogoModal>
  );
}
