import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/baseDatos';
import { EncabezadoVista } from '../../ui/componentes/EncabezadoVista';
import { Insignia } from '../../ui/componentes/Insignia';
import { Tarjeta } from '../../ui/componentes/Tarjeta';

/** Vista estructural del historial unificado y racha flexible (Bloque 3). */
export function VistaHistorial() {
  const resumen = useLiveQuery(async () => {
    const [misiones, expediciones, lecturas] = await Promise.all([
      db.misiones.count(),
      db.expediciones.count(),
      db.registrosLectura.count(),
    ]);
    return {
      misiones,
      expediciones,
      lecturas,
      total: misiones + expediciones + lecturas,
    };
  });

  return (
    <section className="space-y-6">
      <EncabezadoVista
        titulo="Historial"
        descripcion="Registro de actividades completadas, tiempo dedicado y racha flexible."
      />

      <Tarjeta className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-texto">
            Próximamente (Bloque 3)
          </h2>
          <Insignia tono="acento">RF-05 · RN-02</Insignia>
        </div>
        <p className="text-sm text-texto-secundario">
          Reunirá una línea de tiempo filtrable de misiones completadas,
          expediciones completas o parciales y sesiones de lectura, junto con el
          indicador de racha flexible que no reinicia tu progreso al descansar.
        </p>
        <p className="border-t border-borde pt-3 text-sm font-medium tabular-nums text-texto">
          {resumen === undefined
            ? 'Cargando…'
            : `${resumen.total} ${resumen.total === 1 ? 'actividad registrada' : 'actividades registradas'} (${resumen.misiones} misiones, ${resumen.expediciones} expediciones, ${resumen.lecturas} lecturas)`}
        </p>
      </Tarjeta>
    </section>
  );
}
