import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef } from 'react';
import balance from '../../content/balance.json';
import { db } from '../../db/baseDatos';
import { finalizarExpedicion } from '../../db/operaciones';
import type { Expedicion } from '../../domain/tipos';
import { useAvisos } from '../../ui/componentes/sistemaAvisos';
import type { VistaActiva } from '../../ui/layout/navegacion';
import {
  desmarcarCierreEnCurso,
  guardarResumenCierrePendiente,
  intentarMarcarCierreEnCurso,
  intentarMarcarNotificada,
} from './estadoCierreExpedicion';
import {
  calcularTiemposExpedicion,
  notificarExpedicionLista,
  useRelojReal,
  type TiemposExpedicion,
} from './relojExpedicion';

const TOPE_DIARIO_MIN = balance.expedicion.topeMinutosDiariosRecompensaPlena;

export interface EstadoVigilanciaExpedicion {
  expedicionActiva: Expedicion | undefined;
  tiemposActiva: TiemposExpedicion | null;
}

/**
 * Vigila globalmente la expedición activa desde el marco principal.
 * Al vencer el reloj real, la finaliza de forma idempotente, guarda su resumen
 * pendiente y emite los avisos correspondientes (persistente si el usuario está
 * fuera de la vista de Expedición).
 */
export function useVigilanciaExpedicionActiva(
  vistaActual: VistaActiva,
): EstadoVigilanciaExpedicion {
  const { mostrarAviso } = useAvisos();
  const vistaActualRef = useRef<VistaActiva>(vistaActual);

  useEffect(() => {
    vistaActualRef.current = vistaActual;
  }, [vistaActual]);

  const expedicionActiva = useLiveQuery(() =>
    db.expediciones.where('estado').equals('activa').first(),
  );
  const ahoraMs = useRelojReal(Boolean(expedicionActiva));

  const tiemposActiva: TiemposExpedicion | null = expedicionActiva
    ? calcularTiemposExpedicion(
        expedicionActiva.iniciadaEn,
        expedicionActiva.duracionPlanificadaMs,
        ahoraMs,
      )
    : null;

  useEffect(() => {
    if (
      !expedicionActiva ||
      expedicionActiva.id === undefined ||
      !tiemposActiva?.finalizada
    ) {
      return;
    }

    const idExpedicion = expedicionActiva.id;
    if (!intentarMarcarCierreEnCurso(idExpedicion)) {
      return;
    }

    const actividadCerrada = expedicionActiva.actividad;
    const misionVinculadaId = expedicionActiva.misionId;
    const personajesIds = [...expedicionActiva.personajesIds];

    void (async () => {
      try {
        const resultado = await finalizarExpedicion(idExpedicion, {
          interrumpida: false,
        });

        guardarResumenCierrePendiente({
          expedicionId: idExpedicion,
          actividad: actividadCerrada,
          misionId: misionVinculadaId,
          personajesIds,
          resultado,
        });

        if (!resultado.yaFinalizada) {
          if (intentarMarcarNotificada(idExpedicion)) {
            notificarExpedicionLista(actividadCerrada, idExpedicion);
          }

          const partesDetalle = [
            `+${resultado.xpGanada} XP`,
            `+${resultado.monedasGanadas} monedas`,
          ];
          if (resultado.materialesGanados > 0) {
            partesDetalle.push(`+${resultado.materialesGanados} materiales`);
          }
          if (resultado.puntosVinculoGanados > 0) {
            partesDetalle.push(`+${resultado.puntosVinculoGanados} vínculo`);
          }
          if (resultado.aplicoTopeDiario) {
            partesDetalle.push(
              `Tope saludable diario aplicado (${TOPE_DIARIO_MIN} min)`,
            );
          }

          if (vistaActualRef.current !== 'expedicion') {
            mostrarAviso({
              titulo: `¡Expedición lista: ${actividadCerrada}!`,
              detalle: `Volvé a Expedición para ver tu recompensa · ${partesDetalle.join(' · ')}`,
              tono: 'exito',
              duracionMs: 0,
            });
          } else {
            mostrarAviso({
              titulo: `Expedición completada: ${actividadCerrada}`,
              detalle: partesDetalle.join(' · '),
              tono: 'exito',
            });
          }

          if (resultado.subidasNivel.length > 0) {
            mostrarAviso({
              titulo: '¡Subida de nivel!',
              detalle: resultado.subidasNivel
                .map((subida) => `${subida.nombre} (Nv. ${subida.nivelNuevo})`)
                .join(', '),
              tono: 'xp',
            });
          }

          if (resultado.subidasVinculo.length > 0) {
            mostrarAviso({
              titulo: '¡Vínculo fortalecido!',
              detalle: resultado.subidasVinculo
                .map(
                  (subida) =>
                    `${subida.nombre} (Vínculo ${subida.nivelNuevo})`,
                )
                .join(', '),
              tono: 'vinculo',
            });
          }
        }
      } catch {
        // Permite reintentar el cierre en el siguiente ciclo si la operación falló.
        desmarcarCierreEnCurso(idExpedicion);
      }
    })();
  }, [expedicionActiva, tiemposActiva?.finalizada, mostrarAviso]);

  return { expedicionActiva, tiemposActiva };
}
