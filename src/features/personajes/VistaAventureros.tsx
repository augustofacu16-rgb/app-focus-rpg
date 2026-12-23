import { useLiveQuery } from 'dexie-react-hooks';
import balance from '../../content/balance.json';
import { db } from '../../db/baseDatos';
import { BarraProgreso } from '../../ui/componentes/BarraProgreso';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { ContenedorPersonaje } from '../../ui/contenedores/ContenedorPersonaje';

const ETIQUETAS_ROL: Record<string, string> = {
  guia: 'Guía',
  aventurero: 'Aventurero',
  bibliotecaria: 'Bibliotecaria',
};

/** Vista de aventureros con lista real desde IndexedDB y detalle pendiente (Bloque 3). */
export function VistaAventureros() {
  const personajes = useLiveQuery(() => db.personajes.toArray());

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Aventureros"
        descripcion="Progresión de nivel, experiencia y vínculo de tu equipo."
      />

      <Tarjeta className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-texto">
            Próximamente (Bloque 3)
          </h2>
          <Insignia tono="acento">RF-03</Insignia>
        </div>
        <p className="text-sm text-texto-secundario">
          La ficha detallada mostrará la curva de experiencia, el historial de
          participación y la evolución automática de nivel y vínculo al
          completar expediciones y sesiones de biblioteca.
        </p>
        <p className="border-t border-borde pt-3 text-sm font-medium tabular-nums text-texto">
          {personajes === undefined
            ? 'Cargando…'
            : `${personajes.length} ${personajes.length === 1 ? 'personaje registrado' : 'personajes registrados'}`}
        </p>
      </Tarjeta>

      {personajes === undefined ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando…
          </p>
        </Tarjeta>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {personajes.map((pj) => (
            <ContenedorPersonaje
              key={pj.id}
              nombre={pj.nombre}
              rol={ETIQUETAS_ROL[pj.rol] ?? pj.rol}
            >
              <div className="flex flex-wrap gap-2">
                <Insignia tono="xp">Nivel {pj.nivel}</Insignia>
                <Insignia tono="vinculo">Vínculo {pj.nivelVinculo}</Insignia>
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
      )}
    </section>
  );
}
