import { Lock, Sparkles } from 'lucide-react';
import { type FormEvent, useId, useRef, useState } from 'react';
import balance from '../../content/balance.json';
import { formatearErrorAlmacenamiento } from '../../db/respaldo';
import {
  esFechaDDMMAAAAValida,
  formatearFechaDDMMAAAA,
  obtenerFechaLocalISO,
  parsearFechaDDMMAAAAaISO,
} from '../../domain/fechas';
import type { Libro, RegistroLectura } from '../../domain/tipos';
import {
  LIMITES_TEXTO,
  validarNumeroCampo,
  validarTextoCampo,
} from '../../domain/validacion';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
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

interface PropiedadesFormularioLibroContenido {
  libroEditar: Libro | null;
  onCancelar: () => void;
  onGuardar: (datos: DatosFormularioLibro) => Promise<void>;
  onGuardado?: () => void;
}

interface PropiedadesDialogoFormularioLibro {
  abierto: boolean;
  libroEditar: Libro | null;
  onCerrar: () => void;
  onGuardar: (datos: DatosFormularioLibro) => Promise<void>;
}

function procesarCambioNumerico(
  nuevoTexto: string,
  etiqueta: string,
  min: number,
  opcional: boolean,
): { aceptarValor: boolean; error?: string } {
  if (nuevoTexto.includes('-')) {
    return {
      aceptarValor: false,
      error: `No se permiten números negativos en ${etiqueta}.`,
    };
  }

  if (nuevoTexto.trim() === '') {
    return opcional
      ? { aceptarValor: true }
      : {
          aceptarValor: true,
          error: `Ingresá un número válido en ${etiqueta}.`,
        };
  }

  const validacion = validarNumeroCampo(nuevoTexto, {
    min,
    entero: true,
    etiqueta,
    permitirVacioComoCero: false,
  });

  return {
    aceptarValor: true,
    error: validacion.ok ? undefined : validacion.error,
  };
}

/** Contenido reutilizable del formulario para dar de alta o editar manualmente un libro (OPEN-11). */
export function FormularioLibroContenido({
  libroEditar,
  onCancelar,
  onGuardar,
  onGuardado,
}: PropiedadesFormularioLibroContenido) {
  const esEdicion = libroEditar !== null;
  const idTitulo = useId();
  const idAutor = useId();
  const idPaginasTotales = useId();
  const idPaginaActual = useId();
  const idCapitulo = useId();
  const idNotaFinal = useId();

  const refTitulo = useRef<HTMLInputElement>(null);
  const refAutor = useRef<HTMLInputElement>(null);
  const refCapitulo = useRef<HTMLInputElement>(null);
  const refPaginasTotales = useRef<HTMLInputElement>(null);
  const refPaginaActual = useRef<HTMLInputElement>(null);
  const refNotaFinal = useRef<HTMLTextAreaElement>(null);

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
  const [errores, setErrores] = useState<{
    titulo?: string;
    autor?: string;
    capituloActual?: string;
    paginasTotales?: string;
    paginaActual?: string;
    portada?: string;
    notaFinal?: string;
    general?: string;
  }>({});

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const nuevosErrores: typeof errores = {};
    let primerInvalido: HTMLElement | null = null;

    const valTitulo = validarTextoCampo(titulo, {
      max: LIMITES_TEXTO.tituloLibro,
      etiqueta: 'título del libro',
      requerido: true,
    });
    if (!valTitulo.ok) {
      nuevosErrores.titulo = valTitulo.error;
      primerInvalido ??= refTitulo.current;
    }

    const valAutor = validarTextoCampo(autor, {
      max: LIMITES_TEXTO.autorLibro,
      etiqueta: 'autor',
      requerido: false,
    });
    if (!valAutor.ok) {
      nuevosErrores.autor = valAutor.error;
      primerInvalido ??= refAutor.current;
    }

    const valCapitulo = validarTextoCampo(capituloActual, {
      max: LIMITES_TEXTO.capitulo,
      etiqueta: 'capítulo actual',
      requerido: false,
    });
    if (!valCapitulo.ok) {
      nuevosErrores.capituloActual = valCapitulo.error;
      primerInvalido ??= refCapitulo.current;
    }

    let paginasTotalesNum: number | undefined;
    if (!esEdicion || paginasTotales.trim() !== '') {
      const valPaginasTotales = validarNumeroCampo(paginasTotales, {
        min: 1,
        entero: true,
        etiqueta: 'páginas totales',
        permitirVacioComoCero: false,
      });
      if (!valPaginasTotales.ok) {
        nuevosErrores.paginasTotales = valPaginasTotales.error;
        primerInvalido ??= refPaginasTotales.current;
      } else {
        paginasTotalesNum = valPaginasTotales.numero;
      }
    }

    let paginaActualNum: number | undefined;
    if (esEdicion) {
      const valPaginaActual = validarNumeroCampo(paginaActual, {
        min: 0,
        entero: true,
        etiqueta: 'página actual',
        permitirVacioComoCero: false,
      });
      if (!valPaginaActual.ok) {
        nuevosErrores.paginaActual = valPaginaActual.error;
        primerInvalido ??= refPaginaActual.current;
      } else {
        paginaActualNum = valPaginaActual.numero;
        if (
          paginasTotalesNum !== undefined &&
          paginaActualNum !== undefined &&
          paginaActualNum > paginasTotalesNum
        ) {
          nuevosErrores.paginaActual =
            'La página actual no puede superar las páginas totales.';
          primerInvalido ??= refPaginaActual.current;
        }
      }
    }

    const portadaLimpia = portada.trim();
    if (!esEdicion && !esUrlPortadaValida(portadaLimpia)) {
      nuevosErrores.portada =
        'Seleccioná o cargá una portada válida para registrar el libro.';
    } else if (esEdicion && portadaLimpia && !esUrlPortadaValida(portadaLimpia)) {
      nuevosErrores.portada = 'La portada ingresada no es válida.';
    }

    let notaFinalLimpia: string | undefined;
    if (libroEditar?.estado === 'completado') {
      const valNota = validarTextoCampo(notaFinal, {
        max: LIMITES_TEXTO.notaFinal,
        etiqueta: 'nota final',
        requerido: false,
      });
      if (!valNota.ok) {
        nuevosErrores.notaFinal = valNota.error;
        primerInvalido ??= refNotaFinal.current;
      } else {
        notaFinalLimpia = valNota.valorLimpio || undefined;
      }
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      primerInvalido?.focus();
      return;
    }

    setErrores({});
    setGuardando(true);
    try {
      await onGuardar({
        titulo: valTitulo.valorLimpio,
        autor: valAutor.valorLimpio || undefined,
        paginasTotales: paginasTotalesNum,
        paginaActual: paginaActualNum,
        capituloActual: valCapitulo.valorLimpio || undefined,
        portada: portadaLimpia || undefined,
        notaFinal: notaFinalLimpia,
      });
      onGuardado?.();
    } catch (err) {
      setErrores({
        general: formatearErrorAlmacenamiento(
          err,
          'No se pudo guardar el libro.',
        ),
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form noValidate onSubmit={manejarEnvio} className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={idTitulo}
              className="block text-sm font-medium text-texto"
            >
              Título *
            </label>
            <span className="text-xs tabular-nums text-texto-secundario">
              {titulo.length} / {LIMITES_TEXTO.tituloLibro}
            </span>
          </div>
          <input
            ref={refTitulo}
            id={idTitulo}
            type="text"
            required
            maxLength={LIMITES_TEXTO.tituloLibro}
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value);
              if (errores.titulo) {
                setErrores((prev) => ({ ...prev, titulo: undefined }));
              }
            }}
            aria-invalid={Boolean(errores.titulo)}
            aria-describedby={errores.titulo ? `${idTitulo}-error` : undefined}
            placeholder="Ej.: El nombre del viento"
            className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
          />
          <MensajeErrorCampo id={`${idTitulo}-error`} mensaje={errores.titulo} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={idAutor}
                className="block text-sm font-medium text-texto"
              >
                Autor (opcional)
              </label>
              <span className="text-xs tabular-nums text-texto-secundario">
                {autor.length} / {LIMITES_TEXTO.autorLibro}
              </span>
            </div>
            <input
              ref={refAutor}
              id={idAutor}
              type="text"
              maxLength={LIMITES_TEXTO.autorLibro}
              value={autor}
              onChange={(e) => {
                setAutor(e.target.value);
                if (errores.autor) {
                  setErrores((prev) => ({ ...prev, autor: undefined }));
                }
              }}
              aria-invalid={Boolean(errores.autor)}
              aria-describedby={errores.autor ? `${idAutor}-error` : undefined}
              placeholder="Nombre del autor o autora"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
            <MensajeErrorCampo id={`${idAutor}-error`} mensaje={errores.autor} />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={idCapitulo}
                className="block text-sm font-medium text-texto"
              >
                Capítulo actual (opcional)
              </label>
              <span className="text-xs tabular-nums text-texto-secundario">
                {capituloActual.length} / {LIMITES_TEXTO.capitulo}
              </span>
            </div>
            <input
              ref={refCapitulo}
              id={idCapitulo}
              type="text"
              maxLength={LIMITES_TEXTO.capitulo}
              value={capituloActual}
              onChange={(e) => {
                setCapituloActual(e.target.value);
                if (errores.capituloActual) {
                  setErrores((prev) => ({ ...prev, capituloActual: undefined }));
                }
              }}
              aria-invalid={Boolean(errores.capituloActual)}
              aria-describedby={
                errores.capituloActual ? `${idCapitulo}-error` : undefined
              }
              placeholder="Ej.: Cap. 3"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
            <MensajeErrorCampo
              id={`${idCapitulo}-error`}
              mensaje={errores.capituloActual}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={idPaginasTotales}
              className="block text-sm font-medium text-texto"
            >
              {esEdicion ? 'Páginas totales (opcional)' : 'Páginas totales *'}
            </label>
            <input
              ref={refPaginasTotales}
              id={idPaginasTotales}
              type="text"
              inputMode="numeric"
              required={!esEdicion}
              value={paginasTotales}
              onChange={(e) => {
                const res = procesarCambioNumerico(
                  e.target.value,
                  'páginas totales',
                  1,
                  esEdicion,
                );
                if (res.aceptarValor) {
                  setPaginasTotales(e.target.value);
                }
                setErrores((prev) => ({ ...prev, paginasTotales: res.error }));
              }}
              aria-invalid={Boolean(errores.paginasTotales)}
              aria-describedby={
                errores.paginasTotales ? `${idPaginasTotales}-error` : undefined
              }
              placeholder="Ej.: 320"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto placeholder:text-texto-secundario/70"
            />
            <MensajeErrorCampo
              id={`${idPaginasTotales}-error`}
              mensaje={errores.paginasTotales}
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
                ref={refPaginaActual}
                id={idPaginaActual}
                type="text"
                inputMode="numeric"
                value={paginaActual}
                onChange={(e) => {
                  const res = procesarCambioNumerico(
                    e.target.value,
                    'página actual',
                    0,
                    false,
                  );
                  if (res.aceptarValor) {
                    setPaginaActual(e.target.value);
                  }
                  setErrores((prev) => ({ ...prev, paginaActual: res.error }));
                }}
                aria-invalid={Boolean(errores.paginaActual)}
                aria-describedby={
                  errores.paginaActual ? `${idPaginaActual}-error` : undefined
                }
                className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
              />
              <MensajeErrorCampo
                id={`${idPaginaActual}-error`}
                mensaje={errores.paginaActual}
              />
            </div>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <SelectorPortada
            valor={portada}
            onCambiar={(nuevaPortada) => {
              setPortada(nuevaPortada);
              if (errores.portada) {
                setErrores((prev) => ({ ...prev, portada: undefined }));
              }
            }}
            obligatoria={!esEdicion}
          />
          <MensajeErrorCampo mensaje={errores.portada} />
        </div>

        {libroEditar?.estado === 'completado' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={idNotaFinal}
                className="block text-sm font-medium text-texto"
              >
                Nota final (opcional)
              </label>
              <span className="text-xs tabular-nums text-texto-secundario">
                {notaFinal.length} / {LIMITES_TEXTO.notaFinal}
              </span>
            </div>
            <textarea
              ref={refNotaFinal}
              id={idNotaFinal}
              rows={3}
              maxLength={LIMITES_TEXTO.notaFinal}
              value={notaFinal}
              onChange={(e) => {
                setNotaFinal(e.target.value);
                if (errores.notaFinal) {
                  setErrores((prev) => ({ ...prev, notaFinal: undefined }));
                }
              }}
              aria-invalid={Boolean(errores.notaFinal)}
              aria-describedby={
                errores.notaFinal ? `${idNotaFinal}-error` : undefined
              }
              placeholder="Balance personal o recuerdo que te dejó el libro."
              className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
            <MensajeErrorCampo
              id={`${idNotaFinal}-error`}
              mensaje={errores.notaFinal}
            />
          </div>
        ) : null}

        <MensajeErrorCampo mensaje={errores.general} />

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={onCancelar}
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
  );
}

/** Modal accesible para dar de alta o editar manualmente un libro (OPEN-11). */
export function DialogoFormularioLibro({
  abierto,
  libroEditar,
  onCerrar,
  onGuardar,
}: PropiedadesDialogoFormularioLibro) {
  const esEdicion = libroEditar !== null;

  return (
    <DialogoModal
      abierto={abierto}
      titulo={esEdicion ? 'Editar libro' : 'Agregar libro'}
      descripcion={
        esEdicion
          ? 'Podés ajustar todos los metadatos y la cantidad total de páginas cuando quieras.'
          : 'Cargá los datos de tu lectura manualmente. Las páginas totales y la portada son obligatorias.'
      }
      onCerrar={onCerrar}
      className="w-[min(94vw,40rem)]"
    >
      <FormularioLibroContenido
        libroEditar={libroEditar}
        onCancelar={onCerrar}
        onGuardar={onGuardar}
        onGuardado={onCerrar}
      />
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

interface PropiedadesFormularioSesionLecturaContenido {
  capituloSugerido?: string;
  minutosIniciales?: number;
  sesionEditar?: RegistroLectura | null;
  onCancelar: () => void;
  onGuardar: (datos: DatosFormularioSesion) => Promise<void>;
  onGuardado?: () => void;
}

interface PropiedadesDialogoSesionLectura {
  abierto: boolean;
  tituloLibro: string;
  capituloSugerido?: string;
  minutosIniciales?: number;
  sesionEditar?: RegistroLectura | null;
  onCerrar: () => void;
  onGuardar: (datos: DatosFormularioSesion) => Promise<void>;
}

/** Contenido reutilizable del formulario para registrar o editar una sesión de lectura (`[P51]`). */
export function FormularioSesionLecturaContenido({
  capituloSugerido,
  minutosIniciales,
  sesionEditar = null,
  onCancelar,
  onGuardar,
  onGuardado,
}: PropiedadesFormularioSesionLecturaContenido) {
  const esEdicion = sesionEditar !== null;
  const idFecha = useId();
  const idMinutos = useId();
  const idPaginas = useId();
  const idCapitulo = useId();
  const idReflexion = useId();

  const refFecha = useRef<HTMLInputElement>(null);
  const refMinutos = useRef<HTMLInputElement>(null);
  const refPaginas = useRef<HTMLInputElement>(null);
  const refCapitulo = useRef<HTMLInputElement>(null);
  const refReflexion = useRef<HTMLTextAreaElement>(null);

  const [fechaTexto, setFechaTexto] = useState(() =>
    formatearFechaDDMMAAAA(sesionEditar?.fecha ?? obtenerFechaLocalISO()),
  );
  const [minutos, setMinutos] = useState(() =>
    sesionEditar
      ? String(sesionEditar.minutos)
      : minutosIniciales !== undefined
        ? String(Math.max(1, Math.round(minutosIniciales)))
        : '25',
  );
  const [paginasLeidas, setPaginasLeidas] = useState(
    sesionEditar ? String(sesionEditar.paginasLeidas) : '0',
  );
  const [capitulo, setCapitulo] = useState(
    sesionEditar?.capitulo ?? capituloSugerido ?? '',
  );
  const [reflexion, setReflexion] = useState(sesionEditar?.reflexion ?? '');
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<{
    fecha?: string;
    minutos?: string;
    paginasLeidas?: string;
    capitulo?: string;
    reflexion?: string;
    general?: string;
  }>({});

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const nuevosErrores: typeof errores = {};
    let primerInvalido: HTMLElement | null = null;

    const fechaISO = parsearFechaDDMMAAAAaISO(fechaTexto);
    if (!fechaTexto.trim()) {
      nuevosErrores.fecha =
        'Indicá la fecha de la sesión en formato DD/MM/AAAA.';
      primerInvalido ??= refFecha.current;
    } else if (!esFechaDDMMAAAAValida(fechaTexto) || !fechaISO) {
      nuevosErrores.fecha =
        'Ingresá una fecha válida en formato DD/MM/AAAA (ej.: 23/12/2026).';
      primerInvalido ??= refFecha.current;
    }

    const valMinutos = validarNumeroCampo(minutos, {
      min: 1,
      entero: true,
      etiqueta: 'minutos leídos',
      permitirVacioComoCero: false,
    });
    if (!valMinutos.ok) {
      nuevosErrores.minutos = valMinutos.error;
      primerInvalido ??= refMinutos.current;
    }

    const valPaginas = validarNumeroCampo(paginasLeidas, {
      min: 0,
      entero: true,
      etiqueta: 'páginas leídas',
      permitirVacioComoCero: false,
    });
    if (!valPaginas.ok) {
      nuevosErrores.paginasLeidas = valPaginas.error;
      primerInvalido ??= refPaginas.current;
    }

    const valCapitulo = validarTextoCampo(capitulo, {
      max: LIMITES_TEXTO.capitulo,
      etiqueta: 'capítulo',
      requerido: false,
    });
    if (!valCapitulo.ok) {
      nuevosErrores.capitulo = valCapitulo.error;
      primerInvalido ??= refCapitulo.current;
    }

    const valReflexion = validarTextoCampo(reflexion, {
      max: LIMITES_TEXTO.reflexionSesion,
      etiqueta: 'reflexión privada',
      requerido: false,
    });
    if (!valReflexion.ok) {
      nuevosErrores.reflexion = valReflexion.error;
      primerInvalido ??= refReflexion.current;
    }

    if (
      Object.keys(nuevosErrores).length > 0 ||
      !fechaISO ||
      valMinutos.numero === undefined ||
      valPaginas.numero === undefined
    ) {
      setErrores(nuevosErrores);
      primerInvalido?.focus();
      return;
    }

    setErrores({});
    setGuardando(true);
    try {
      await onGuardar({
        fecha: fechaISO,
        minutos: valMinutos.numero,
        paginasLeidas: valPaginas.numero,
        capitulo: valCapitulo.valorLimpio || undefined,
        reflexion: valReflexion.valorLimpio || undefined,
      });
      onGuardado?.();
    } catch (err) {
      setErrores({
        general: formatearErrorAlmacenamiento(
          err,
          'No se pudo guardar la sesión.',
        ),
      });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form noValidate onSubmit={manejarEnvio} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={idFecha}
              className="block text-sm font-medium text-texto"
            >
              Fecha (DD/MM/AAAA) *
            </label>
            <input
              ref={refFecha}
              id={idFecha}
              type="text"
              inputMode="numeric"
              placeholder="DD/MM/AAAA"
              maxLength={10}
              required
              value={fechaTexto}
              onChange={(e) => {
                setFechaTexto(e.target.value);
                if (errores.fecha) {
                  setErrores((prev) => ({ ...prev, fecha: undefined }));
                }
              }}
              aria-invalid={Boolean(errores.fecha)}
              aria-describedby={errores.fecha ? `${idFecha}-error` : undefined}
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto placeholder:text-texto-secundario/70"
            />
            <MensajeErrorCampo id={`${idFecha}-error`} mensaje={errores.fecha} />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={idMinutos}
              className="block text-sm font-medium text-texto"
            >
              Minutos leídos *
            </label>
            <input
              ref={refMinutos}
              id={idMinutos}
              type="text"
              inputMode="numeric"
              required
              value={minutos}
              onChange={(e) => {
                const res = procesarCambioNumerico(
                  e.target.value,
                  'minutos leídos',
                  1,
                  false,
                );
                if (res.aceptarValor) {
                  setMinutos(e.target.value);
                }
                setErrores((prev) => ({ ...prev, minutos: res.error }));
              }}
              aria-invalid={Boolean(errores.minutos)}
              aria-describedby={
                errores.minutos ? `${idMinutos}-error` : undefined
              }
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
            />
            <MensajeErrorCampo
              id={`${idMinutos}-error`}
              mensaje={errores.minutos}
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
              ref={refPaginas}
              id={idPaginas}
              type="text"
              inputMode="numeric"
              value={paginasLeidas}
              onChange={(e) => {
                const res = procesarCambioNumerico(
                  e.target.value,
                  'páginas leídas',
                  0,
                  false,
                );
                if (res.aceptarValor) {
                  setPaginasLeidas(e.target.value);
                }
                setErrores((prev) => ({ ...prev, paginasLeidas: res.error }));
              }}
              aria-invalid={Boolean(errores.paginasLeidas)}
              aria-describedby={
                errores.paginasLeidas ? `${idPaginas}-error` : undefined
              }
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base tabular-nums text-texto"
            />
            <MensajeErrorCampo
              id={`${idPaginas}-error`}
              mensaje={errores.paginasLeidas}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={idCapitulo}
                className="block text-sm font-medium text-texto"
              >
                Capítulo (opcional)
              </label>
              <span className="text-xs tabular-nums text-texto-secundario">
                {capitulo.length} / {LIMITES_TEXTO.capitulo}
              </span>
            </div>
            <input
              ref={refCapitulo}
              id={idCapitulo}
              type="text"
              maxLength={LIMITES_TEXTO.capitulo}
              value={capitulo}
              onChange={(e) => {
                setCapitulo(e.target.value);
                if (errores.capitulo) {
                  setErrores((prev) => ({ ...prev, capitulo: undefined }));
                }
              }}
              aria-invalid={Boolean(errores.capitulo)}
              aria-describedby={
                errores.capitulo ? `${idCapitulo}-error` : undefined
              }
              placeholder="Ej.: Cap. 4"
              className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
            />
            <MensajeErrorCampo
              id={`${idCapitulo}-error`}
              mensaje={errores.capitulo}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={idReflexion}
              className="block text-sm font-medium text-texto"
            >
              Reflexión privada (opcional)
            </label>
            <span className="text-xs tabular-nums text-texto-secundario">
              {reflexion.length} / {LIMITES_TEXTO.reflexionSesion}
            </span>
          </div>
          <textarea
            ref={refReflexion}
            id={idReflexion}
            rows={3}
            maxLength={LIMITES_TEXTO.reflexionSesion}
            value={reflexion}
            onChange={(e) => {
              setReflexion(e.target.value);
              if (errores.reflexion) {
                setErrores((prev) => ({ ...prev, reflexion: undefined }));
              }
            }}
            aria-invalid={Boolean(errores.reflexion)}
            aria-describedby={
              errores.reflexion ? `${idReflexion}-error` : undefined
            }
            placeholder="Anotá una idea, cita o sensación de esta sesión…"
            className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
          />
          <MensajeErrorCampo
            id={`${idReflexion}-error`}
            mensaje={errores.reflexion}
          />
          <p className="flex items-center gap-1.5 text-xs text-texto-secundario">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Tu reflexión se guarda únicamente en este dispositivo (sin enviarse
              a servidores).
            </span>
          </p>
        </div>

        <MensajeErrorCampo mensaje={errores.general} />

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={onCancelar}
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
  );
}

/** Modal para registrar o editar una sesión de lectura (`[P51]`). */
export function DialogoSesionLectura({
  abierto,
  tituloLibro,
  capituloSugerido,
  minutosIniciales,
  sesionEditar = null,
  onCerrar,
  onGuardar,
}: PropiedadesDialogoSesionLectura) {
  const esEdicion = sesionEditar !== null;

  return (
    <DialogoModal
      abierto={abierto}
      titulo={esEdicion ? 'Editar sesión de lectura' : 'Registrar lectura'}
      descripcion={tituloLibro}
      onCerrar={onCerrar}
    >
      <FormularioSesionLecturaContenido
        capituloSugerido={capituloSugerido}
        minutosIniciales={minutosIniciales}
        sesionEditar={sesionEditar}
        onCancelar={onCerrar}
        onGuardar={onGuardar}
        onGuardado={onCerrar}
      />
    </DialogoModal>
  );
}

interface PropiedadesFormularioCompletarLibroContenido {
  libro: Libro;
  onCancelar: () => void;
  onConfirmar: (notaFinal?: string) => Promise<void>;
  onConfirmado?: () => void;
}

interface PropiedadesDialogoCompletarLibro {
  abierto: boolean;
  libro: Libro;
  onCerrar: () => void;
  onConfirmar: (notaFinal?: string) => Promise<void>;
}

/** Contenido reutilizable del formulario para completar un libro explicando la bonificación RN-06. */
export function FormularioCompletarLibroContenido({
  libro,
  onCancelar,
  onConfirmar,
  onConfirmado,
}: PropiedadesFormularioCompletarLibroContenido) {
  const idNota = useId();
  const refNota = useRef<HTMLTextAreaElement>(null);
  const [notaFinal, setNotaFinal] = useState(libro.notaFinal ?? '');
  const [guardando, setGuardando] = useState(false);
  const [errorNota, setErrorNota] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);

  const bono = balance.biblioteca.bonificacionLibroCompletado;

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorNota(null);
    setErrorGeneral(null);

    const valNota = validarTextoCampo(notaFinal, {
      max: LIMITES_TEXTO.notaFinal,
      etiqueta: 'nota final',
      requerido: false,
    });
    if (!valNota.ok) {
      setErrorNota(valNota.error ?? 'Nota final inválida.');
      refNota.current?.focus();
      return;
    }

    setGuardando(true);
    try {
      await onConfirmar(valNota.valorLimpio || undefined);
      onConfirmado?.();
    } catch (err) {
      setErrorGeneral(
        err instanceof Error
          ? err.message
          : 'No se pudo completar el libro.',
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form noValidate onSubmit={manejarEnvio} className="space-y-4">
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
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={idNota}
              className="block text-sm font-medium text-texto"
            >
              Nota final (opcional)
            </label>
            <span className="text-xs tabular-nums text-texto-secundario">
              {notaFinal.length} / {LIMITES_TEXTO.notaFinal}
            </span>
          </div>
          <textarea
            ref={refNota}
            id={idNota}
            rows={3}
            maxLength={LIMITES_TEXTO.notaFinal}
            value={notaFinal}
            onChange={(e) => {
              setNotaFinal(e.target.value);
              if (errorNota) {
                setErrorNota(null);
              }
            }}
            aria-invalid={Boolean(errorNota)}
            aria-describedby={errorNota ? `${idNota}-error` : undefined}
            placeholder="¿Qué te llevás de este libro?"
            className="w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
          />
          <MensajeErrorCampo id={`${idNota}-error`} mensaje={errorNota} />
        </div>

        <MensajeErrorCampo mensaje={errorGeneral} />

        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={onCancelar}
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
  );
}

/** Modal para completar un libro explicando la bonificación RN-06. */
export function DialogoCompletarLibro({
  abierto,
  libro,
  onCerrar,
  onConfirmar,
}: PropiedadesDialogoCompletarLibro) {
  return (
    <DialogoModal
      abierto={abierto}
      titulo="Completar libro"
      descripcion={libro.titulo}
      onCerrar={onCerrar}
    >
      <FormularioCompletarLibroContenido
        libro={libro}
        onCancelar={onCerrar}
        onConfirmar={onConfirmar}
        onConfirmado={onCerrar}
      />
    </DialogoModal>
  );
}

interface PropiedadesConfirmarEliminacionContenido {
  mensaje: string;
  etiquetaConfirmar: string;
  onCancelar: () => void;
  onConfirmar: () => Promise<void>;
  onConfirmado?: () => void;
}

interface PropiedadesDialogoConfirmarEliminacion {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  etiquetaConfirmar: string;
  onCerrar: () => void;
  onConfirmar: () => Promise<void>;
}

/** Contenido reutilizable de confirmación destructiva con foco inicial seguro en "Cancelar" (`modern-web-guidance`). */
export function ConfirmarEliminacionContenido({
  mensaje,
  etiquetaConfirmar,
  onCancelar,
  onConfirmar,
  onConfirmado,
}: PropiedadesConfirmarEliminacionContenido) {
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarConfirmacion() {
    setError(null);
    setEliminando(true);
    try {
      await onConfirmar();
      onConfirmado?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo completar la eliminación.',
      );
    } finally {
      setEliminando(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-texto-secundario">{mensaje}</p>

      <MensajeErrorCampo mensaje={error} />

      <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
        <button
          type="button"
          autoFocus
          onClick={onCancelar}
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
  );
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
  return (
    <DialogoModal
      abierto={abierto}
      titulo={titulo}
      onCerrar={onCerrar}
    >
      <ConfirmarEliminacionContenido
        mensaje={mensaje}
        etiquetaConfirmar={etiquetaConfirmar}
        onCancelar={onCerrar}
        onConfirmar={onConfirmar}
        onConfirmado={onCerrar}
      />
    </DialogoModal>
  );
}
