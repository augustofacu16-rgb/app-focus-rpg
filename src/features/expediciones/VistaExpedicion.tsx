import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/baseDatos';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';

/** Vista estructural del motor de expediciones cronometradas (Bloque 3). */
export function VistaExpedicion() {
  const totalExpediciones = useLiveQuery(() => db.expediciones.count());

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Expedición"
        descripcion="Sesiones de enfoque cronometradas con reloj real."
      />

      <Tarjeta className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-texto">
            Próximamente (Bloque 3)
          </h2>
          <Insignia tono="acento">RF-02 · RN-04 · RN-05 · RNF-03</Insignia>
        </div>
        <p className="text-sm text-texto-secundario">
          Permitirá elegir una actividad libre o vinculada a una misión, definir
          la duración y los aventureros participantes, recuperar sesiones tras
          cerrar la pestaña usando el reloj real, acreditar recompensas
          proporcionales si se interrumpe y aplicar el tope diario saludable.
        </p>
        <p className="border-t border-borde pt-3 text-sm font-medium tabular-nums text-texto">
          {totalExpediciones === undefined
            ? 'Cargando…'
            : `${totalExpediciones} ${totalExpediciones === 1 ? 'expedición registrada' : 'expediciones registradas'}`}
        </p>
      </Tarjeta>
    </section>
  );
}
