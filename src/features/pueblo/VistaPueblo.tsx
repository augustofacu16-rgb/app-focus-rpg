import { useLiveQuery } from 'dexie-react-hooks';
import { Coins, Package } from 'lucide-react';
import balance from '../../content/balance.json';
import dialogos from '../../content/dialogos.json';
import edificiosContenido from '../../content/edificios.json';
import personajesContenido from '../../content/personajes.json';
import { db } from '../../db/baseDatos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { CajaDialogo } from '../../ui/contenedores/CajaDialogo';
import { ContenedorEscena } from '../../ui/contenedores/ContenedorEscena';
import { ContenedorPersonaje } from '../../ui/contenedores/ContenedorPersonaje';

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

/** Vista principal de resumen del pueblo, recursos, biblioteca y aventureros. */
export function VistaPueblo() {
  const biblioteca = useLiveQuery(() => db.edificios.get('biblioteca'));
  const personajes = useLiveQuery(() => db.personajes.toArray());
  const recursos = useLiveQuery(() => db.recursos.get('principal'));

  const cargando =
    biblioteca === undefined ||
    personajes === undefined ||
    recursos === undefined;

  const definicionBiblioteca = edificiosContenido.find(
    (edificio) => edificio.id === 'biblioteca',
  );
  const estadoActual = biblioteca?.estadoVisual ?? 'danada';
  const infoEstado = definicionBiblioteca?.estados[estadoActual];

  const primerDialogo = dialogos.bienvenida[0];
  const hablantePrimerDialogo =
    personajesContenido.find((pj) => pj.id === primerDialogo?.personajeId)
      ?.nombre ?? primerDialogo?.personajeId ?? 'Personaje';

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Pueblo — Resumen"
        descripcion="Estado general de tus recursos, la biblioteca y tu equipo."
      />

      {cargando ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando…
          </p>
        </Tarjeta>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Tarjeta className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-superficie-alt text-acento">
                <Coins className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-texto-secundario">
                  Monedas
                </p>
                <p className="text-2xl font-bold tabular-nums text-texto">
                  {recursos?.monedas ?? 0}
                </p>
              </div>
            </Tarjeta>

            <Tarjeta className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-superficie-alt text-acento">
                <Package className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-texto-secundario">
                  Materiales
                </p>
                <p className="text-2xl font-bold tabular-nums text-texto">
                  {recursos?.materiales ?? 0}
                </p>
              </div>
            </Tarjeta>
          </div>

          <ContenedorEscena
            titulo={definicionBiblioteca?.nombre ?? 'Biblioteca'}
            estadoTexto={`Estado: ${infoEstado?.etiqueta ?? estadoActual}`}
            fondo={infoEstado?.fondo}
          />

          {primerDialogo ? (
            <CajaDialogo
              hablante={hablantePrimerDialogo}
              texto={primerDialogo.texto}
            />
          ) : null}

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-texto">Aventureros</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {personajes.map((pj) => (
                <ContenedorPersonaje
                  key={pj.id}
                  nombre={pj.nombre}
                  rol={ETIQUETAS_ROL[pj.rol] ?? pj.rol}
                >
                  <div className="flex flex-wrap gap-2">
                    <Insignia tono="xp">Nivel {pj.nivel}</Insignia>
                    <Insignia tono="vinculo">
                      Vínculo {pj.nivelVinculo}
                    </Insignia>
                  </div>
                  <BarraProgreso
                    etiqueta="XP"
                    valor={pj.xp}
                    maximo={balance.progresion.xpBaseNivel}
                    variante="xp"
                  />
                  <BarraProgreso
                    etiqueta="Vínculo"
                    valor={pj.puntosVinculo}
                    maximo={balance.progresion.puntosPorNivelVinculo}
                    variante="vinculo"
                  />
                </ContenedorPersonaje>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
