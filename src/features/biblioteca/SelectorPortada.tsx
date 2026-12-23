import { BookOpen, ImagePlus, Link2, Palette } from 'lucide-react';
import { type ChangeEvent, useId, useState } from 'react';
import { LIMITES_TEXTO, validarTextoCampo } from '../../domain/validacion';
import { MensajeErrorCampo } from '../../ui/componentes/MensajeErrorCampo';
import {
  PORTADAS_BASE,
  esUrlExternaPortada,
  esUrlPortadaValida,
  obtenerPortadaBasePorDataUrl,
  redimensionarImagenPortada,
} from './portadas';

type ModoPortada = 'predefinida' | 'archivo' | 'url';

interface PropiedadesSelectorPortada {
  valor: string;
  onCambiar: (nuevaPortada: string) => void;
  obligatoria?: boolean;
}

function detectarModoInicial(valor: string): ModoPortada {
  if (!valor) {
    return 'predefinida';
  }
  if (obtenerPortadaBasePorDataUrl(valor)) {
    return 'predefinida';
  }
  if (esUrlExternaPortada(valor)) {
    return 'url';
  }
  if (valor.startsWith('data:image/')) {
    return 'archivo';
  }
  return 'url';
}

/** Selector accesible de portada de libro: base SVG, imagen local redimensionada o URL https. */
export function SelectorPortada({
  valor,
  onCambiar,
  obligatoria = true,
}: PropiedadesSelectorPortada) {
  const idGrupo = useId();
  const idArchivo = useId();
  const idUrl = useId();
  const idErrorLocal = useId();

  const [modo, setModo] = useState<ModoPortada>(() => detectarModoInicial(valor));
  const [urlTexto, setUrlTexto] = useState<string>(() =>
    esUrlExternaPortada(valor) ? valor : '',
  );
  const [procesando, setProcesando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [vistaFallida, setVistaFallida] = useState<string | null>(null);

  function cambiarModo(nuevoModo: ModoPortada) {
    setModo(nuevoModo);
    setErrorLocal(null);
    setVistaFallida(null);
    if (nuevoModo === 'url') {
      if (urlTexto.trim() && esUrlExternaPortada(urlTexto)) {
        onCambiar(urlTexto.trim());
      }
    }
  }

  async function manejarArchivo(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    if (!archivo) {
      return;
    }

    setProcesando(true);
    setErrorLocal(null);
    setVistaFallida(null);

    try {
      const dataUrl = await redimensionarImagenPortada(archivo, 240);
      onCambiar(dataUrl);
    } catch (error) {
      setErrorLocal(
        error instanceof Error
          ? error.message
          : 'No se pudo procesar la imagen seleccionada.',
      );
    } finally {
      setProcesando(false);
      evento.target.value = '';
    }
  }

  function manejarCambioUrl(evento: ChangeEvent<HTMLInputElement>) {
    const texto = evento.target.value;
    setUrlTexto(texto);
    setVistaFallida(null);

    const validacionTexto = validarTextoCampo(texto, {
      max: LIMITES_TEXTO.urlPortada,
      etiqueta: 'URL de portada',
      requerido: false,
    });
    if (!validacionTexto.ok) {
      setErrorLocal(validacionTexto.error ?? 'URL de portada inválida.');
      onCambiar('');
      return;
    }

    const limpio = validacionTexto.valorLimpio;
    if (!limpio) {
      setErrorLocal(null);
      onCambiar('');
      return;
    }

    if (esUrlExternaPortada(limpio)) {
      setErrorLocal(null);
      onCambiar(limpio);
    } else {
      setErrorLocal('Ingresá una URL válida que comience con https://');
      onCambiar('');
    }
  }

  const tieneVistaPrevia =
    esUrlPortadaValida(valor) && vistaFallida !== valor;

  return (
    <fieldset className="space-y-3 rounded-xl border border-borde bg-superficie-alt/50 p-3.5">
      <legend className="px-1 text-sm font-semibold text-texto">
        Portada del libro{obligatoria ? ' *' : ''}
      </legend>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {(
          [
            { id: 'predefinida', etiqueta: 'Portada base', Icono: Palette },
            { id: 'archivo', etiqueta: 'Subir imagen', Icono: ImagePlus },
            { id: 'url', etiqueta: 'URL https://', Icono: Link2 },
          ] as const
        ).map(({ id, etiqueta, Icono }) => {
          const activo = modo === id;
          return (
            <label
              key={id}
              className={[
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                activo
                  ? 'border-acento bg-superficie text-acento'
                  : 'border-borde bg-superficie text-texto hover:border-acento/60',
              ].join(' ')}
            >
              <input
                type="radio"
                name={`${idGrupo}-modo`}
                value={id}
                checked={activo}
                onChange={() => cambiarModo(id)}
                className="h-4 w-4 accent-acento"
              />
              <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{etiqueta}</span>
            </label>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex-1 space-y-2">
          {modo === 'predefinida' ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PORTADAS_BASE.map((portada) => {
                const seleccionada = valor === portada.dataUrl;
                return (
                  <button
                    key={portada.id}
                    type="button"
                    aria-pressed={seleccionada}
                    onClick={() => {
                      setErrorLocal(null);
                      setVistaFallida(null);
                      onCambiar(portada.dataUrl);
                    }}
                    className={[
                      'flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors',
                      seleccionada
                        ? 'border-2 border-acento bg-superficie'
                        : 'border-borde bg-superficie hover:border-acento/60',
                    ].join(' ')}
                  >
                    <img
                      src={portada.dataUrl}
                      alt={portada.nombre}
                      className="aspect-[2/3] w-full rounded object-cover"
                    />
                    <span className="text-[11px] font-medium leading-tight text-texto">
                      {portada.nombre}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {modo === 'archivo' ? (
            <div className="space-y-2">
              <label
                htmlFor={idArchivo}
                className="block text-sm font-medium text-texto"
              >
                Elegí una imagen de tu dispositivo
              </label>
              <input
                id={idArchivo}
                type="file"
                accept="image/*"
                onChange={manejarArchivo}
                className="block min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto file:mr-3 file:rounded-md file:border-0 file:bg-acento file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-acento-texto"
              />
              <p className="text-xs text-texto-secundario">
                Se redimensiona automáticamente en tu navegador (máx. 240 px de
                ancho) para guardarse de forma ligera en local.
              </p>
              {procesando ? (
                <p className="text-xs font-medium text-acento" role="status">
                  Optimizando imagen…
                </p>
              ) : null}
            </div>
          ) : null}

          {modo === 'url' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={idUrl}
                  className="block text-sm font-medium text-texto"
                >
                  Dirección de la portada (https://)
                </label>
                <span className="text-xs tabular-nums text-texto-secundario">
                  {urlTexto.length} / {LIMITES_TEXTO.urlPortada}
                </span>
              </div>
              <input
                id={idUrl}
                type="url"
                inputMode="url"
                maxLength={LIMITES_TEXTO.urlPortada}
                value={urlTexto}
                onChange={manejarCambioUrl}
                aria-invalid={Boolean(errorLocal)}
                aria-describedby={errorLocal ? idErrorLocal : undefined}
                placeholder="https://ejemplo.com/portada.webp"
                className="min-h-11 w-full rounded-lg border border-borde bg-superficie px-3 py-2 text-base text-texto placeholder:text-texto-secundario/70"
              />
              <p className="text-xs text-texto-secundario">
                Si usás una URL externa, requiere conexión para visualizarse.
              </p>
            </div>
          ) : null}

          <MensajeErrorCampo id={idErrorLocal} mensaje={errorLocal} />
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1">
          <span className="text-xs font-medium text-texto-secundario">
            Vista previa
          </span>
          <div className="flex aspect-[2/3] w-24 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie">
            {tieneVistaPrevia ? (
              <img
                src={valor}
                alt="Vista previa de la portada seleccionada"
                className="h-full w-full object-cover"
                onError={() => setVistaFallida(valor)}
              />
            ) : (
              <BookOpen
                className="h-8 w-8 text-texto-secundario"
                aria-hidden="true"
              />
            )}
          </div>
          {vistaFallida ? (
            <MensajeErrorCampo
              mensaje="No se pudo cargar la imagen."
              claseExtra="max-w-36 text-xs"
            />
          ) : null}
        </div>
      </div>
    </fieldset>
  );
}
