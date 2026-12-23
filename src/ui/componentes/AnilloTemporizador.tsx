import { motion, useReducedMotion } from 'motion/react';
import { useId } from 'react';
import { calcularGeometriaAnillo } from './anilloTemporizador';

/** Propiedades del anillo circular de progreso para el temporizador de expediciones. */
export interface PropiedadesAnilloTemporizador {
  valor: number;
  maximo: number;
  textoPrincipal: string;
  etiquetaEstado: string;
  subtexto?: string;
  etiquetaAccesible: string;
  finalizada?: boolean;
  tamano?: number;
  grosor?: number;
  className?: string;
}

/**
 * Anillo SVG animado con Motion para visualizar el avance de una expedición.
 * Expone un `<progress>` nativo oculto visualmente para accesibilidad semántica.
 */
export function AnilloTemporizador({
  valor,
  maximo,
  textoPrincipal,
  etiquetaEstado,
  subtexto,
  etiquetaAccesible,
  finalizada = false,
  tamano = 220,
  grosor = 14,
  className = '',
}: PropiedadesAnilloTemporizador) {
  const idProgreso = useId();
  const reducirMovimiento = useReducedMotion();
  const maxSeguro = maximo > 0 ? maximo : 1;
  const valorSeguro = Math.min(Math.max(valor, 0), maxSeguro);
  const { radio, circunferencia, desplazamientoTrazo } =
    calcularGeometriaAnillo(valorSeguro, maxSeguro, tamano, grosor);
  const centro = tamano / 2;

  return (
    <div
      className={[
        'relative mx-auto flex w-full items-center justify-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ maxWidth: `${tamano}px` }}
    >
      <label htmlFor={idProgreso} className="sr-only">
        {etiquetaAccesible}
      </label>
      <progress
        id={idProgreso}
        value={valorSeguro}
        max={maxSeguro}
        className="sr-only"
      />

      <svg
        viewBox={`0 0 ${tamano} ${tamano}`}
        className="h-auto w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={centro}
          cy={centro}
          r={radio}
          fill="none"
          stroke="var(--barra-pista)"
          strokeWidth={grosor}
        />
        <motion.circle
          cx={centro}
          cy={centro}
          r={radio}
          fill="none"
          stroke={finalizada ? 'var(--barra-restauracion)' : 'var(--barra-xp)'}
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={circunferencia}
          initial={false}
          animate={{ strokeDashoffset: desplazamientoTrazo }}
          transition={
            reducirMovimiento
              ? { duration: 0 }
              : { duration: 0.35, ease: 'easeOut' }
          }
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="text-xs font-medium text-texto-secundario">
          {etiquetaEstado}
        </span>
        <span
          aria-live="off"
          className="mt-1 text-4xl font-bold tracking-tight tabular-nums text-texto sm:text-5xl"
        >
          {textoPrincipal}
        </span>
        {subtexto ? (
          <span className="mt-1 text-xs text-texto-secundario">{subtexto}</span>
        ) : null}
      </div>
    </div>
  );
}
