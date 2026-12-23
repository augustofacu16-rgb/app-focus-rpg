import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type VarianteBarra = 'xp' | 'vinculo' | 'restauracion';

interface PropiedadesBarraProgreso {
  valor: number;
  maximo: number;
  etiqueta: string;
  variante: VarianteBarra;
  detalle?: string;
}

const CLASES_VARIANTE: Record<VarianteBarra, string> = {
  xp: 'bg-xp',
  vinculo: 'bg-vinculo',
  restauracion: 'bg-restauracion',
};

/**
 * Barra de progreso accesible:
 * - Expone un elemento nativo `<progress>` asociado a su `<label>` según la guía `progress`.
 * - Anima visualmente el ancho con Motion respetando `useReducedMotion`.
 */
export function BarraProgreso({
  valor,
  maximo,
  etiqueta,
  variante,
  detalle,
}: PropiedadesBarraProgreso) {
  const id = useId();
  const reducirMovimiento = useReducedMotion();
  const maxSeguro = Number.isFinite(maximo) && maximo > 0 ? maximo : 1;
  const valorFinito = Number.isFinite(valor) ? valor : 0;
  const valorSeguro = Math.min(Math.max(0, valorFinito), maxSeguro);
  const porcentaje = (valorSeguro / maxSeguro) * 100;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <label htmlFor={id} className="font-medium text-texto-secundario">
          {etiqueta}
        </label>
        <span className="tabular-nums text-texto">
          {detalle ?? `${valorSeguro} / ${maxSeguro}`}
        </span>
      </div>

      <progress
        id={id}
        value={valorSeguro}
        max={maxSeguro}
        className="sr-only"
      />

      <div
        aria-hidden="true"
        className="h-2.5 w-full overflow-hidden rounded-full bg-pista"
      >
        <motion.div
          className={`h-full rounded-full ${CLASES_VARIANTE[variante]}`}
          initial={false}
          animate={{ width: `${porcentaje}%` }}
          transition={
            reducirMovimiento
              ? { duration: 0 }
              : { duration: 0.35, ease: 'easeOut' }
          }
        />
      </div>
    </div>
  );
}
