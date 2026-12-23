import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/baseDatos';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';

/** Vista estructural del tablero diario de misiones (Bloque 3). */
export function VistaMisiones() {
  const totalMisiones = useLiveQuery(() => db.misiones.count());

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Misiones"
        descripcion="Planificación diaria de objetivos con prioridad y dificultad."
      />

      <Tarjeta className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-texto">
            Próximamente (Bloque 3)
          </h2>
          <Insignia tono="acento">RF-01 · RN-02 · RN-03</Insignia>
        </div>
        <p className="text-sm text-texto-secundario">
          Permitirá dar de alta objetivos del día con prioridad y dificultad,
          ver la recompensa estimada y completar, editar, posponer o eliminar
          misiones sin penalizaciones ni obligación de usar temporizador.
        </p>
        <p className="border-t border-borde pt-3 text-sm font-medium tabular-nums text-texto">
          {totalMisiones === undefined
            ? 'Cargando…'
            : `${totalMisiones} ${totalMisiones === 1 ? 'misión registrada' : 'misiones registradas'}`}
        </p>
      </Tarjeta>
    </section>
  );
}
