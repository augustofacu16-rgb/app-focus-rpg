import type { ReactNode } from 'react';
import { VISTAS, type IdVista } from './navegacion';

interface PropiedadesMarcoPrincipal {
  vistaActual: IdVista;
  children: ReactNode;
}

/**
 * Estructura adaptable de la aplicación:
 * - Escritorio (md+): barra lateral izquierda fija con las 6 vistas.
 * - Móvil: barra inferior fija respetando safe-area y áreas táctiles >= 44px.
 */
export function MarcoPrincipal({ vistaActual, children }: PropiedadesMarcoPrincipal) {
  return (
    <div className="min-h-dvh bg-app text-texto md:flex">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-acento focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-acento-texto"
      >
        Saltar al contenido
      </a>

      {/* Barra lateral fija en escritorio y barra inferior compacta en móvil */}
      <aside className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-superficie md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-e md:border-t-0">
        <div className="hidden border-b border-borde px-5 py-4 md:block">
          <p className="text-lg font-bold tracking-tight text-texto">Focus RPG</p>
          <p className="text-xs text-texto-secundario">Productividad y progreso</p>
        </div>

        <nav
          aria-label="Navegación principal"
          className="px-1 pt-1 md:flex-1 md:overflow-y-auto md:p-3"
          style={{
            paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(0.25rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.25rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <ul className="grid grid-cols-6 gap-0.5 md:flex md:flex-col md:gap-1">
            {VISTAS.map(({ id, etiqueta, icono: Icono }) => {
              const activa = id === vistaActual;
              return (
                <li key={id}>
                  <a
                    href={`#/${id}`}
                    aria-current={activa ? 'page' : undefined}
                    className={[
                      'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] leading-tight transition-colors md:flex-row md:justify-start md:gap-3 md:px-3 md:py-2.5 md:text-sm',
                      activa
                        ? 'border-b-2 border-acento bg-superficie-alt font-semibold text-texto md:border-b-0 md:border-s-4'
                        : 'border-b-2 border-transparent font-medium text-texto-secundario hover:bg-superficie-alt hover:text-texto md:border-b-0 md:border-s-4',
                    ].join(' ')}
                  >
                    <Icono
                      className={activa ? 'h-5 w-5 shrink-0 text-acento' : 'h-5 w-5 shrink-0'}
                      aria-hidden="true"
                    />
                    <span className="max-w-full truncate">{etiqueta}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <main
        id="contenido-principal"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-24 focus:outline-none sm:px-6 md:py-8"
      >
        {children}
      </main>
    </div>
  );
}
