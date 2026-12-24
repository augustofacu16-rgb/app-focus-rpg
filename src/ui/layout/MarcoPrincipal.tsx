import { useLiveQuery } from 'dexie-react-hooks';
import { Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { db } from '../../db/baseDatos';
import {
  calcularTiemposExpedicion,
  formatearDuracion,
  useRelojReal,
} from '../../features/expediciones/relojExpedicion';
import { IndicadorRecurso } from '../componentes/IndicadorRecurso';
import { esVistaInmersiva, VISTAS, type VistaActiva } from './navegacion';

interface PropiedadesMarcoPrincipal {
  vistaActual: VistaActiva;
  children: ReactNode;
}

/**
 * Estructura adaptable de la aplicación:
 * - Escritorio (md+): barra lateral izquierda fija con las 6 vistas y estado de expedición.
 * - Móvil: barra inferior fija respetando safe-area y áreas táctiles >= 44px.
 */
export function MarcoPrincipal({
  vistaActual,
  children,
}: PropiedadesMarcoPrincipal) {
  const expedicionActiva = useLiveQuery(() =>
    db.expediciones.where('estado').equals('activa').first(),
  );
  const recursos = useLiveQuery(() => db.recursos.get('principal'));
  const ahoraMs = useRelojReal(Boolean(expedicionActiva));

  const tiemposActiva = expedicionActiva
    ? calcularTiemposExpedicion(
        expedicionActiva.iniciadaEn,
        expedicionActiva.duracionPlanificadaMs,
        ahoraMs,
      )
    : null;

  const textoEstadoExpedicion = tiemposActiva
    ? tiemposActiva.finalizada
      ? '¡Expedición lista!'
      : formatearDuracion(tiemposActiva.restanteMs, 'restante')
    : null;

  const vistaInmersiva = esVistaInmersiva(vistaActual);

  return (
    <div className="min-h-dvh bg-app text-texto md:flex">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-acento focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-acento-texto"
      >
        Saltar al contenido
      </a>

      {/* Barra lateral fija en escritorio y barra inferior compacta en móvil */}
      <aside className="fixed inset-x-0 bottom-0 z-40 min-h-[var(--barra-movil-alto)] border-t border-borde bg-superficie md:sticky md:top-0 md:flex md:h-dvh md:min-h-0 md:w-60 md:shrink-0 md:flex-col md:border-e md:border-t-0">
        <div className="hidden border-b border-borde px-5 py-4 md:block">
          <p className="text-lg font-bold tracking-tight text-texto">Focus RPG</p>
          <p className="text-xs text-texto-secundario">Productividad y progreso</p>
        </div>

        <div
          className="hidden border-b border-borde px-3 py-2.5 md:block"
          aria-label="Recursos disponibles"
        >
          <div className="flex flex-wrap gap-1.5">
            <IndicadorRecurso
              tipo="monedas"
              etiqueta="Monedas"
              valor={recursos?.monedas ?? 0}
              compacto
            />
            <IndicadorRecurso
              tipo="materiales"
              etiqueta="Materiales"
              valor={recursos?.materiales ?? 0}
              compacto
            />
          </div>
        </div>

        {expedicionActiva && textoEstadoExpedicion ? (
          <div className="hidden border-b border-borde p-3 md:block">
            <a
              href="#/expedicion"
              className="flex min-h-11 items-center gap-2.5 rounded-lg border border-acento/50 bg-superficie-alt px-3 py-2 text-sm transition-colors hover:border-acento"
            >
              <Timer
                className={
                  tiemposActiva?.finalizada
                    ? 'h-5 w-5 shrink-0 text-restauracion'
                    : 'h-5 w-5 shrink-0 text-acento'
                }
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-texto-secundario">
                  {expedicionActiva.actividad}
                </span>
                <span className="block font-semibold tabular-nums text-texto">
                  {textoEstadoExpedicion}
                </span>
              </span>
            </a>
          </div>
        ) : null}

        <nav
          aria-label="Navegación principal"
          className="flex min-h-[calc(var(--barra-movil-alto)-1px)] items-center px-1 pt-1 md:block md:min-h-0 md:flex-1 md:overflow-y-auto md:p-3"
          style={{
            paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom, 0px))',
            paddingLeft: 'max(0.25rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(0.25rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <ul className="grid w-full grid-cols-6 gap-0.5 md:flex md:flex-col md:gap-1">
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
                      className={
                        activa
                          ? 'h-5 w-5 shrink-0 text-acento'
                          : 'h-5 w-5 shrink-0'
                      }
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

      <div className="min-w-0 flex-1">
        {!vistaInmersiva ? (
          <div className="sticky top-0 z-30 border-b border-borde bg-superficie px-3 py-2 md:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                aria-label="Recursos disponibles"
              >
                <IndicadorRecurso
                  tipo="monedas"
                  etiqueta="Monedas"
                  valor={recursos?.monedas ?? 0}
                  compacto
                />
                <IndicadorRecurso
                  tipo="materiales"
                  etiqueta="Materiales"
                  valor={recursos?.materiales ?? 0}
                  compacto
                />
              </div>

              {expedicionActiva && textoEstadoExpedicion ? (
                <a
                  href="#/expedicion"
                  className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-acento/50 bg-superficie-alt px-3 py-1.5 text-sm"
                >
                  <Timer
                    className={
                      tiemposActiva?.finalizada
                        ? 'h-4 w-4 shrink-0 text-restauracion'
                        : 'h-4 w-4 shrink-0 text-acento'
                    }
                    aria-hidden="true"
                  />
                  <span className="max-w-[9rem] truncate text-texto-secundario">
                    {expedicionActiva.actividad}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-texto">
                    {textoEstadoExpedicion}
                  </span>
                </a>
              ) : null}
            </div>
          </div>
        ) : null}

        <main
          id="contenido-principal"
          tabIndex={-1}
          className={
            vistaInmersiva
              ? 'relative w-full h-[calc(100dvh-var(--barra-movil-alto)-env(safe-area-inset-bottom,0px))] overflow-hidden p-0 focus:outline-none md:h-dvh'
              : 'mx-auto w-full max-w-5xl px-4 pt-5 pb-24 focus:outline-none sm:px-6 md:py-8'
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
