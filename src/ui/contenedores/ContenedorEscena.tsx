import { ImageOff } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import {
  formatearEstadoConEtapa,
  resolverRutaFondo,
} from './resolucionAssets';

/** Punto clicable superpuesto sobre el lienzo 16:9 de la escena. */
export interface ZonaInteractivaEscena {
  id: string;
  etiqueta: string;
  destinoHref: string;
  /** Porcentaje horizontal [0..100] sobre el lienzo 16:9. */
  xPorcentaje: number;
  /** Porcentaje vertical [0..100] sobre el lienzo 16:9. */
  yPorcentaje: number;
  detalle?: string;
}

/** Propiedades del contenedor estructural de escena 16:9. */
export interface PropiedadesContenedorEscena {
  titulo: string;
  estadoTexto: string;
  /** Nombre de archivo o ruta dentro de `/assets/fondos/`. */
  fondo?: string;
  /** Indicador opcional de etapa (ej. '1/3', '2/3', '3/3'). */
  etapa?: string;
  /** Puntos clicables (hotspots) superpuestos sobre la escena 16:9. */
  zonasInteractivas?: readonly ZonaInteractivaEscena[];
}

/**
 * Recuadro con proporción fija 16:9 preparado para el arte definitivo del cliente.
 * Intenta renderizar la imagen de `/assets/fondos/`; si no existe aún, muestra
 * un bloque técnico limpio con el título, el estado y las zonas interactivas.
 */
export function ContenedorEscena({
  titulo,
  estadoTexto,
  fondo,
  etapa,
  zonasInteractivas,
}: PropiedadesContenedorEscena) {
  const [imagenFallida, setImagenFallida] = useState<string | null>(null);
  const reducirMovimiento = useReducedMotion();
  const rutaFondo = resolverRutaFondo(fondo);
  const mostrarImagen = rutaFondo !== null && imagenFallida !== rutaFondo;
  const estadoVisible = formatearEstadoConEtapa(estadoTexto, etapa);
  const claveTransicion = `${rutaFondo ?? 'sin-fondo'}|${estadoVisible}`;
  const hayZonas = Boolean(zonasInteractivas && zonasInteractivas.length > 0);

  return (
    <figure className="min-w-0 max-w-full overflow-hidden rounded-xl border border-borde bg-superficie">
      <div className="relative aspect-video w-full bg-superficie-alt">
        <motion.div
          key={claveTransicion}
          initial={reducirMovimiento ? false : { opacity: 0.35 }}
          animate={{ opacity: 1 }}
          transition={
            reducirMovimiento
              ? { duration: 0 }
              : { duration: 0.3, ease: 'easeOut' }
          }
          className="h-full w-full"
        >
          {mostrarImagen ? (
            <img
              src={rutaFondo}
              alt={`${titulo} — ${estadoVisible}`}
              className="h-full w-full object-cover"
              onError={() => setImagenFallida(rutaFondo)}
            />
          ) : (
            <div className="flex h-full w-full min-w-0 flex-col items-center justify-center gap-2 p-6 text-center">
              <ImageOff
                className="h-8 w-8 shrink-0 text-texto-secundario"
                aria-hidden="true"
              />
              <p className="min-w-0 max-w-full text-base font-semibold text-texto break-words">
                {titulo}
              </p>
              <p className="min-w-0 max-w-full text-sm text-texto-secundario break-words">
                {estadoVisible}
              </p>
              <p className="mt-1 min-w-0 max-w-full rounded-md border border-dashed border-borde px-2.5 py-1 text-xs text-texto-secundario break-words">
                Contenedor 16:9 listo para arte
                {fondo ? ` (${fondo})` : ''}
              </p>
            </div>
          )}
        </motion.div>

        {hayZonas
          ? zonasInteractivas!.map((zona) => (
              <a
                key={zona.id}
                href={zona.destinoHref}
                title={zona.detalle}
                style={{
                  left: `${Math.min(95, Math.max(5, zona.xPorcentaje))}%`,
                  top: `${Math.min(92, Math.max(8, zona.yPorcentaje))}%`,
                  boxShadow: 'var(--sombra-suave)',
                }}
                className="absolute hidden min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-lg border border-borde bg-superficie/95 px-3 text-xs font-semibold whitespace-nowrap text-texto hover:border-acento hover:text-acento sm:inline-flex"
              >
                <span>{zona.etiqueta}</span>
              </a>
            ))
          : null}
      </div>

      {hayZonas ? (
        <div
          aria-label="Accesos rápidos de la escena"
          className="flex flex-wrap gap-2 border-t border-borde bg-superficie-alt p-3 sm:hidden"
        >
          {zonasInteractivas!.map((zona) => (
            <a
              key={zona.id}
              href={zona.destinoHref}
              className="inline-flex min-h-11 items-center rounded-lg border border-borde bg-superficie px-3 text-xs font-semibold text-texto hover:border-acento hover:text-acento"
            >
              {zona.etiqueta}
            </a>
          ))}
        </div>
      ) : null}

      <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-borde px-4 py-2.5 text-sm">
        <span className="min-w-0 font-medium text-texto break-words">
          {titulo}
        </span>
        <span className="min-w-0 text-texto-secundario break-words">
          {estadoVisible}
        </span>
      </figcaption>
    </figure>
  );
}
