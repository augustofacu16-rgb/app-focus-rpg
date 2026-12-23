import { Compass, ArrowLeft } from 'lucide-react';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { VISTAS } from '../../ui/layout/navegacion';

interface PropiedadesVistaNoEncontrada {
  rutaInvalida: string | null;
}

const OTRAS_VISTAS = VISTAS.filter((vista) => vista.id !== 'pueblo');

/**
 * Vista de error 404 para rutas inexistentes en la navegación por hash.
 * Mantiene la estructura semántica y ofrece recuperación inmediata hacia vistas válidas.
 */
export function VistaNoEncontrada({ rutaInvalida }: PropiedadesVistaNoEncontrada) {
  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Página no encontrada"
        descripcion="Error 404 · La ruta solicitada no existe en Focus RPG."
      />

      <Tarjeta className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-superficie-alt text-acento">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-2">
            <h2 className="text-lg font-semibold text-texto">
              Parece que te saliste del mapa
            </h2>
            <p className="text-sm text-texto-secundario">
              No pudimos encontrar el destino solicitado. Comprueba el enlace o
              regresa a una de las secciones principales para continuar tu
              aventura.
            </p>
            {rutaInvalida ? (
              <p className="min-w-0 break-words text-sm text-texto-secundario">
                Ruta buscada:{' '}
                <code className="break-all rounded bg-superficie-alt px-1.5 py-0.5 font-mono text-xs text-texto">
                  #/{rutaInvalida}
                </code>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="#/pueblo"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-acento px-4 py-2 text-sm font-semibold text-acento-texto transition-opacity hover:opacity-90"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Volver al Pueblo
          </a>
        </div>

        <nav
          aria-label="Accesos rápidos"
          className="border-t border-borde pt-4"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-texto-secundario">
            Otras secciones
          </p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {OTRAS_VISTAS.map(({ id, etiqueta, icono: Icono }) => (
              <li key={id}>
                <a
                  href={`#/${id}`}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-borde bg-superficie-alt px-3 py-2 text-sm font-medium text-texto transition-colors hover:border-acento hover:text-acento"
                >
                  <Icono
                    className="h-4 w-4 shrink-0 text-texto-secundario"
                    aria-hidden="true"
                  />
                  <span>{etiqueta}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </Tarjeta>
    </section>
  );
}
