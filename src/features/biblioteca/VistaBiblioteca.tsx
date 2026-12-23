import { useLiveQuery } from 'dexie-react-hooks';
import edificiosContenido from '../../content/edificios.json';
import { db } from '../../db/baseDatos';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';
import { ContenedorEscena } from '../../ui/contenedores/ContenedorEscena';

/** Vista estructural de la biblioteca y seguimiento de lectura (Bloque 3). */
export function VistaBiblioteca() {
  const biblioteca = useLiveQuery(() => db.edificios.get('biblioteca'));
  const totalLibros = useLiveQuery(() => db.libros.count());

  const definicionBiblioteca = edificiosContenido.find(
    (edificio) => edificio.id === 'biblioteca',
  );
  const estadoActual = biblioteca?.estadoVisual ?? 'danada';
  const infoEstado = definicionBiblioteca?.estados[estadoActual];

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Biblioteca"
        descripcion="Libros en curso, sesiones de lectura y restauración del edificio."
      />

      {biblioteca === undefined ? (
        <Tarjeta>
          <p className="text-sm text-texto-secundario" role="status">
            Cargando…
          </p>
        </Tarjeta>
      ) : (
        <ContenedorEscena
          titulo={definicionBiblioteca?.nombre ?? 'Biblioteca'}
          estadoTexto={`Estado: ${infoEstado?.etiqueta ?? estadoActual}`}
          fondo={infoEstado?.fondo}
        />
      )}

      <Tarjeta className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-texto">
            Próximamente (Bloque 3)
          </h2>
          <Insignia tono="acento">RF-04 · RN-06</Insignia>
        </div>
        <p className="text-sm text-texto-secundario">
          Permitirá registrar y editar libros, cargar y corregir sesiones de
          lectura con reflexiones locales y hacer avanzar la restauración de la
          biblioteca (dañada, parcialmente restaurada y recuperada), con
          bonificación especial al finalizar cada libro.
        </p>
        <p className="border-t border-borde pt-3 text-sm font-medium tabular-nums text-texto">
          {totalLibros === undefined
            ? 'Cargando…'
            : `${totalLibros} ${totalLibros === 1 ? 'libro registrado' : 'libros registrados'}`}
        </p>
      </Tarjeta>
    </section>
  );
}
