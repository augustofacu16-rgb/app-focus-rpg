import { ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  formatearFechaDDMMAAAA,
  sumarDiasFechaISO,
} from '../../domain/fechas';
import type {
  Dificultad,
  EstadoMision,
  Mision,
} from '../../domain/tipos';
import { DialogoModal } from '../../ui/componentes/DialogoModal';
import { Insignia } from '../../ui/componentes/Insignia';
import { obtenerMisionesDelDia } from './misionesDelDia';

/** Propiedades del panel emergente de misiones del día desde el pueblo. */
export interface PropiedadesPanelMisionesDia {
  abierto: boolean;
  misiones: readonly Mision[];
  hoyISO: string;
  onCerrar: () => void;
}

const ETIQUETA_ESTADO: Record<EstadoMision, string> = {
  pendiente: 'Pendiente',
  completada: 'Completada',
  pospuesta: 'Pospuesta',
};

const ETIQUETA_DIFICULTAD: Record<Dificultad, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
};

function formatearFechaEtiqueta(mision: Mision, hoyISO: string): {
  texto: string;
  vencida: boolean;
} {
  const fechaVisible = formatearFechaDDMMAAAA(mision.fecha) || mision.fecha;
  if (mision.estado === 'pendiente' && mision.fecha < hoyISO) {
    return { texto: `Vencida (${fechaVisible})`, vencida: true };
  }
  if (mision.fecha === hoyISO) {
    return { texto: `Hoy (${fechaVisible})`, vencida: false };
  }
  if (mision.fecha === sumarDiasFechaISO(hoyISO, 1)) {
    return { texto: `Mañana (${fechaVisible})`, vencida: false };
  }
  return { texto: fechaVisible, vencida: false };
}

/** Panel de consulta rápida de las misiones de la jornada dentro del pueblo. */
export function PanelMisionesDia({
  abierto,
  misiones,
  hoyISO,
  onCerrar,
}: PropiedadesPanelMisionesDia) {
  const resumen = obtenerMisionesDelDia(misiones, hoyISO);
  const fechaHoyVisible = formatearFechaDDMMAAAA(hoyISO) || hoyISO;

  return (
    <DialogoModal
      abierto={abierto}
      titulo="Misiones del día"
      descripcion={`Resumen de tu jornada (${fechaHoyVisible}) sin penalizaciones.`}
      onCerrar={onCerrar}
      cerrarAlClickFuera
      className="w-[min(94vw,42rem)]"
    >
      <div className="space-y-4">
        <div
          className="grid grid-cols-3 gap-2.5"
          aria-label="Conteo de misiones del día"
        >
          <div className="min-w-0 rounded-xl border border-borde bg-superficie-alt px-3 py-2.5 text-center">
            <p className="text-xl font-bold tabular-nums text-texto">
              {resumen.pendientes}
            </p>
            <p className="text-xs font-medium text-texto-secundario">
              Pendientes
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-restauracion/40 bg-superficie-alt px-3 py-2.5 text-center">
            <p className="text-xl font-bold tabular-nums text-texto">
              {resumen.completadas}
            </p>
            <p className="text-xs font-medium text-texto-secundario">
              Completadas
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-borde bg-superficie-alt px-3 py-2.5 text-center">
            <p className="text-xl font-bold tabular-nums text-texto">
              {resumen.pospuestas}
            </p>
            <p className="text-xs font-medium text-texto-secundario">
              Pospuestas
            </p>
          </div>
        </div>

        {resumen.misiones.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-borde bg-superficie-alt p-5 text-center">
            <CheckCircle2
              className="h-6 w-6 text-restauracion"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-texto">
              No tenés misiones asignadas para hoy.
            </p>
            <p className="text-xs text-texto-secundario">
              Podés descansar tranquilo o sumar objetivos en el tablero completo
              sin penalizaciones.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" aria-label="Listado de misiones del día">
            {resumen.misiones.map((mision) => {
              const esDelDia = mision.prioridad === 'del_dia';
              const esCompletada = mision.estado === 'completada';
              const fechaInfo = formatearFechaEtiqueta(mision, hoyISO);

              return (
                <li
                  key={mision.id ?? `${mision.titulo}-${mision.creadaEn}`}
                  className={[
                    'flex flex-col gap-2 rounded-xl border border-borde bg-superficie-alt p-3.5',
                    esDelDia ? 'border-s-4 border-s-acento' : '',
                    esCompletada ? 'opacity-85' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p
                        className={[
                          'min-w-0 text-sm font-semibold leading-snug break-words',
                          esCompletada
                            ? 'line-through decoration-texto-secundario text-texto-secundario'
                            : 'text-texto',
                        ].join(' ')}
                      >
                        {mision.titulo}
                      </p>
                      <p
                        className={[
                          'text-xs',
                          fechaInfo.vencida
                            ? 'font-medium text-racha'
                            : 'text-texto-secundario',
                        ].join(' ')}
                      >
                        {fechaInfo.texto}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {esDelDia ? (
                        <Insignia tono="acento">Del día</Insignia>
                      ) : null}
                      <Insignia tono="neutro">
                        {ETIQUETA_DIFICULTAD[mision.dificultad]}
                      </Insignia>
                      <Insignia tono={esCompletada ? 'restauracion' : 'neutro'}>
                        {ETIQUETA_ESTADO[mision.estado]}
                      </Insignia>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-end border-t border-borde pt-3">
          <a
            href="#/misiones"
            onClick={onCerrar}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 py-2 text-sm font-medium text-texto hover:border-acento"
          >
            <span>Gestionar tablero completo</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </DialogoModal>
  );
}
