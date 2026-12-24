import {
  Check,
  Clock,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { sumarDiasFechaISO } from '../../domain/fechas';
import type {
  Dificultad,
  EstadoMision,
  Mision,
  Prioridad,
} from '../../domain/tipos';
import { IndicadorRecurso } from './IndicadorRecurso';
import { Insignia } from './Insignia';

/** Propiedades de la tarjeta reutilizable de una misión diaria. */
export interface PropiedadesTarjetaMision {
  mision: Mision;
  hoyISO: string;
  recompensa: {
    xp: number;
    monedas: number;
    puntosVinculoGuia: number;
  };
  onCompletar: (mision: Mision) => void;
  onEditar: (mision: Mision) => void;
  onPosponer: (mision: Mision) => void;
  onReactivar: (mision: Mision) => void;
  onEliminar: (mision: Mision) => void;
}

const ETIQUETA_PRIORIDAD: Record<Prioridad, string> = {
  del_dia: 'Del día',
  normal: 'Normal',
};

const ETIQUETA_DIFICULTAD: Record<Dificultad, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
};

const ETIQUETA_ESTADO: Record<EstadoMision, string> = {
  pendiente: 'Pendiente',
  completada: 'Completada',
  pospuesta: 'Pospuesta',
};

function formatearFechaDDMMAAAA(fechaISO: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaISO);
  if (!match) {
    return fechaISO;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatearFechaMision(fechaISO: string, hoyISO: string): string {
  const fechaVisible = formatearFechaDDMMAAAA(fechaISO);
  if (fechaISO === hoyISO) {
    return `Hoy (${fechaVisible})`;
  }
  if (fechaISO === sumarDiasFechaISO(hoyISO, 1)) {
    return `Mañana (${fechaVisible})`;
  }
  return fechaVisible;
}

/** Tarjeta accesible de misión con insignias, vista previa de recompensa y acciones rápidas. */
export function TarjetaMision({
  mision,
  hoyISO,
  recompensa,
  onCompletar,
  onEditar,
  onPosponer,
  onReactivar,
  onEliminar,
}: PropiedadesTarjetaMision) {
  const esDelDia = mision.prioridad === 'del_dia';
  const esCompletada = mision.estado === 'completada';
  const esPendiente = mision.estado === 'pendiente';
  const esPospuesta = mision.estado === 'pospuesta';

  return (
    <article
      className={[
        'flex flex-col gap-3.5 rounded-xl border border-borde bg-superficie p-4 sm:p-5',
        esDelDia ? 'border-s-4 border-s-acento' : '',
        esCompletada ? 'opacity-85' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3
            className={[
              'min-w-0 text-base font-semibold leading-snug text-texto break-words',
              esCompletada ? 'line-through decoration-texto-secundario' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {mision.titulo}
          </h3>
          <p className="text-xs text-texto-secundario">
            {formatearFechaMision(mision.fecha, hoyISO)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Insignia tono={esDelDia ? 'acento' : 'neutro'}>
            {ETIQUETA_PRIORIDAD[mision.prioridad]}
          </Insignia>
          <Insignia tono="neutro">
            Dificultad: {ETIQUETA_DIFICULTAD[mision.dificultad]}
          </Insignia>
          <Insignia tono={esCompletada ? 'restauracion' : 'neutro'}>
            {ETIQUETA_ESTADO[mision.estado]}
          </Insignia>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <IndicadorRecurso
          tipo="xp"
          etiqueta="XP"
          valor={recompensa.xp}
          prefijo="+"
          compacto
        />
        <IndicadorRecurso
          tipo="monedas"
          etiqueta="monedas"
          valor={recompensa.monedas}
          prefijo="+"
          compacto
        />
        <IndicadorRecurso
          tipo="vinculo"
          etiqueta="vínculo Guía"
          valor={recompensa.puntosVinculoGuia}
          prefijo="+"
          compacto
        />
      </div>

      {!esCompletada ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onCompletar(mision)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-acento px-3.5 text-sm font-semibold text-acento-texto hover:opacity-90"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Completar</span>
          </button>

          {esPendiente && mision.id !== undefined ? (
            <a
              href={`#/expedicion?misionId=${mision.id}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-acento bg-superficie-alt px-3.5 text-sm font-medium text-acento hover:bg-superficie"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Iniciar expedición</span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={() => onEditar(mision)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento"
          >
            <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Editar</span>
          </button>

          {esPendiente ? (
            <button
              type="button"
              onClick={() => onPosponer(mision)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento"
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Posponer para mañana</span>
            </button>
          ) : null}

          {esPospuesta ? (
            <button
              type="button"
              onClick={() => onReactivar(mision)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie-alt px-3.5 text-sm font-medium text-texto hover:border-acento"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Traer a hoy</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onEliminar(mision)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-borde bg-superficie px-3.5 text-sm font-medium text-texto-secundario hover:border-vinculo hover:text-texto"
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Eliminar</span>
          </button>
        </div>
      ) : null}
    </article>
  );
}
