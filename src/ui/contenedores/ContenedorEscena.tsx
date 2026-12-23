import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface PropiedadesContenedorEscena {
  titulo: string;
  estadoTexto: string;
  /** Nombre de archivo o ruta dentro de `/assets/fondos/`. */
  fondo?: string;
}

/**
 * Recuadro con proporción fija 16:9 preparado para el arte definitivo del cliente.
 * Intenta renderizar la imagen de `/assets/fondos/`; si no existe aún, muestra
 * un bloque técnico limpio con el título y el estado actual.
 */
export function ContenedorEscena({
  titulo,
  estadoTexto,
  fondo,
}: PropiedadesContenedorEscena) {
  const [imagenFallida, setImagenFallida] = useState<string | null>(null);
  const rutaFondo = fondo
    ? fondo.startsWith('/')
      ? fondo
      : `/assets/fondos/${fondo}`
    : null;
  const mostrarImagen = rutaFondo !== null && imagenFallida !== rutaFondo;

  return (
    <figure className="overflow-hidden rounded-xl border border-borde bg-superficie">
      <div className="relative aspect-video w-full bg-superficie-alt">
        {mostrarImagen ? (
          <img
            src={rutaFondo}
            alt={`${titulo} — ${estadoTexto}`}
            className="h-full w-full object-cover"
            onError={() => setImagenFallida(rutaFondo)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
            <ImageOff
              className="h-8 w-8 text-texto-secundario"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-texto">{titulo}</p>
            <p className="text-sm text-texto-secundario">{estadoTexto}</p>
            <p className="mt-1 rounded-md border border-dashed border-borde px-2.5 py-1 text-xs text-texto-secundario">
              Contenedor 16:9 listo para arte
              {fondo ? ` (${fondo})` : ''}
            </p>
          </div>
        )}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-borde px-4 py-2.5 text-sm">
        <span className="font-medium text-texto">{titulo}</span>
        <span className="text-texto-secundario">{estadoTexto}</span>
      </figcaption>
    </figure>
  );
}
