import { ChevronLeft, ChevronRight, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { interpolarNombreJugador } from '../../domain/interpolacionTexto';
import { Insignia } from '../componentes/Insignia';
import { resolverCandidatosSprite } from './resolucionAssets';

/** Línea individual dentro de una secuencia de diálogo estilo novela visual. */
export interface LineaDialogo {
  hablante: string;
  texto: string;
  rol?: string;
  sprite?: string;
  expresion?: string;
}

/** Propiedades de la caja de diálogo retrocompatible y secuencial. */
export interface PropiedadesCajaDialogo {
  hablante?: string;
  texto?: string;
  sprite?: string;
  expresion?: string;
  lineas?: readonly LineaDialogo[];
  nombreJugador?: string;
  abiertoPorDefecto?: boolean;
  tituloResumen?: string;
  onFinalizar?: () => void;
}

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

interface PropiedadesAvatarDialogo {
  hablante: string;
  sprite?: string;
  expresion?: string;
}

function AvatarDialogo({
  hablante,
  sprite,
  expresion,
}: PropiedadesAvatarDialogo) {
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
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie-alt text-sm font-bold text-texto">
      {rutaActual ? (
        <img
          src={rutaActual}
          alt={expresion ? `${hablante} (${expresion})` : hablante}
          className="h-full w-full object-cover"
          onError={manejarErrorSprite}
        />
      ) : (
        <span aria-hidden="true">{obtenerIniciales(hablante)}</span>
      )}
    </div>
  );
}

/**
 * Contenedor estructural para diálogos y guiones futuros.
 * - Con `lineas`: ofrece flujo secuencial con navegación Anterior / Siguiente / Saltar (RNF-02).
 * - Con `hablante` y `texto`: conserva el bloque plegable nativo `<details>` / `<summary>`.
 */
export function CajaDialogo({
  hablante,
  texto,
  sprite,
  expresion,
  lineas,
  nombreJugador,
  abiertoPorDefecto = true,
  tituloResumen,
  onFinalizar,
}: PropiedadesCajaDialogo) {
  const [indice, setIndice] = useState(0);

  if (lineas && lineas.length > 0) {
    const indiceSeguro = Math.min(Math.max(indice, 0), lineas.length - 1);
    const lineaActual = lineas[indiceSeguro];
    const textoLinea = interpolarNombreJugador(
      lineaActual.texto,
      nombreJugador,
    );
    const esPrimera = indiceSeguro === 0;
    const esUltima = indiceSeguro === lineas.length - 1;

    return (
      <section
        aria-label={tituloResumen ?? 'Diálogo de personajes'}
        className="min-w-0 max-w-full space-y-3 rounded-xl border border-borde bg-superficie p-4 break-words"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <AvatarDialogo
              hablante={lineaActual.hablante}
              sprite={lineaActual.sprite}
              expresion={lineaActual.expresion}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="min-w-0 text-sm font-semibold text-texto break-words">
                  {lineaActual.hablante}
                </p>
                {lineaActual.rol ? (
                  <Insignia tono="neutro">{lineaActual.rol}</Insignia>
                ) : null}
                {lineaActual.expresion ? (
                  <Insignia tono="neutro">{lineaActual.expresion}</Insignia>
                ) : null}
              </div>
            </div>
          </div>

          <span className="shrink-0 text-xs font-medium tabular-nums text-texto-secundario">
            {indiceSeguro + 1} / {lineas.length}
          </span>
        </div>

        <p className="min-h-[3.25rem] min-w-0 text-sm leading-relaxed text-texto break-words">
          {textoLinea}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borde pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIndice((actual) => Math.max(0, actual - 1))}
              disabled={esPrimera}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Anterior</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (esUltima) {
                  onFinalizar?.();
                } else {
                  setIndice((actual) =>
                    Math.min(lineas.length - 1, actual + 1),
                  );
                }
              }}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-acento px-3.5 text-sm font-semibold text-acento-texto hover:opacity-90"
            >
              <span>{esUltima ? 'Finalizar' : 'Siguiente'}</span>
              {!esUltima ? (
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : null}
            </button>
          </div>

          {onFinalizar ? (
            <button
              type="button"
              onClick={onFinalizar}
              className="inline-flex min-h-11 items-center rounded-lg border border-borde bg-superficie px-3.5 text-sm font-medium text-texto-secundario hover:border-acento hover:text-texto"
            >
              Saltar
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  const textoDetalle = interpolarNombreJugador(texto ?? '', nombreJugador);

  return (
    <details
      open={abiertoPorDefecto}
      className="min-w-0 max-w-full rounded-xl border border-borde bg-superficie"
    >
      <summary className="flex min-h-11 min-w-0 cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-texto break-words select-none hover:bg-superficie-alt">
        <MessageSquare
          className="h-4 w-4 shrink-0 text-acento"
          aria-hidden="true"
        />
        <span className="min-w-0 break-words">
          {tituloResumen ?? `Diálogo — ${hablante ?? 'Personaje'}`}
        </span>
      </summary>
      <div className="min-w-0 border-t border-borde px-4 py-3">
        {sprite ? (
          <div className="flex min-w-0 items-start gap-3">
            <AvatarDialogo
              hablante={hablante ?? 'Personaje'}
              sprite={sprite}
              expresion={expresion}
            />
            <p className="min-w-0 flex-1 text-sm leading-relaxed text-texto break-words">
              {textoDetalle}
            </p>
          </div>
        ) : (
          <p className="min-w-0 text-sm leading-relaxed text-texto break-words">
            {textoDetalle}
          </p>
        )}
      </div>
    </details>
  );
}
