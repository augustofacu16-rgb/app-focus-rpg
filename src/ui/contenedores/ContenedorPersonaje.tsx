import { ChevronRight } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Insignia } from '../componentes/Insignia';
import { resolverCandidatosSprite } from './resolucionAssets';

interface PropiedadesContenedorPersonaje {
  nombre: string;
  rol: string;
  /** Nombre de archivo o ruta dentro de `/assets/personajes/`. */
  sprite?: string;
  /** Variante de expresión opcional (ej. 'neutral', 'feliz', 'concentrada'). */
  expresion?: string;
  /** Muestra una insignia técnica discreta con la expresión activa. */
  mostrarEtiquetaExpresion?: boolean;
  /** Acción opcional para mostrar el botón de acción al pie (no vuelve clicable toda la tarjeta). */
  onSeleccionar?: () => void;
  /** Etiqueta visible del botón de acción cuando `onSeleccionar` está definido. */
  etiquetaAccion?: string;
  children?: ReactNode;
}

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

/**
 * Ficha estructural de personaje preparada para recibir sprites definitivos.
 * Resuelve candidatos por expresión y cae al sprite base o iniciales limpias.
 */
export function ContenedorPersonaje({
  nombre,
  rol,
  sprite,
  expresion,
  mostrarEtiquetaExpresion = false,
  onSeleccionar,
  etiquetaAccion = 'Ver estadísticas detalladas',
  children,
}: PropiedadesContenedorPersonaje) {
  const candidatos = resolverCandidatosSprite(sprite, expresion);
  const claveCandidatos = candidatos.join('|');
  const [estadoFallo, setEstadoFallo] = useState<{
    clave: string;
    indice: number;
  }>({ clave: claveCandidatos, indice: 0 });

  const indiceActual =
    estadoFallo.clave === claveCandidatos ? estadoFallo.indice : 0;
  const rutaActual = candidatos[indiceActual] ?? null;

  function manejarErrorSprite() {
    setEstadoFallo({
      clave: claveCandidatos,
      indice: indiceActual + 1,
    });
  }

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-borde bg-superficie p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie-alt text-lg font-bold text-texto">
          {rutaActual ? (
            <img
              src={rutaActual}
              alt={expresion ? `${nombre} (${expresion})` : nombre}
              className="h-full w-full object-cover"
              onError={manejarErrorSprite}
            />
          ) : (
            <span aria-hidden="true">{obtenerIniciales(nombre)}</span>
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-semibold leading-tight text-texto">
            {nombre}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <Insignia tono="neutro">{rol}</Insignia>
            {mostrarEtiquetaExpresion && expresion ? (
              <Insignia tono="neutro">Expresión: {expresion}</Insignia>
            ) : null}
          </div>
        </div>
      </div>
      {children ? <div className="space-y-2.5">{children}</div> : null}
      {onSeleccionar ? (
        <button
          type="button"
          onClick={onSeleccionar}
          aria-label={`${etiquetaAccion} de ${nombre}`}
          className="mt-auto inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-sm font-medium text-texto transition-colors hover:border-acento hover:text-acento"
        >
          <span>{etiquetaAccion}</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      ) : null}
    </article>
  );
}
