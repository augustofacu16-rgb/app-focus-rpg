import {
  BookOpen,
  Coins,
  Flame,
  Heart,
  Package,
  Sparkles,
} from 'lucide-react';
import { motion, useAnimate, useReducedMotion } from 'motion/react';
import { type ComponentType, useEffect, useRef } from 'react';

/** Categorías semánticas de recursos y progreso del juego. */
export type TipoRecurso =
  | 'monedas'
  | 'materiales'
  | 'xp'
  | 'vinculo'
  | 'restauracion'
  | 'racha';

/** Propiedades de presentación del indicador de recurso o recompensa. */
export interface PropiedadesIndicadorRecurso {
  tipo: TipoRecurso;
  etiqueta: string;
  valor: number | string;
  subtexto?: string;
  prefijo?: string;
  sufijo?: string;
  compacto?: boolean;
  className?: string;
}

interface ConfiguracionTipo {
  Icono: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  claseIcono: string;
  claseBorde: string;
}

const CONFIG_POR_TIPO: Record<TipoRecurso, ConfiguracionTipo> = {
  monedas: {
    Icono: Coins,
    claseIcono: 'text-acento',
    claseBorde: 'border-borde',
  },
  materiales: {
    Icono: Package,
    claseIcono: 'text-texto-secundario',
    claseBorde: 'border-borde',
  },
  xp: {
    Icono: Sparkles,
    claseIcono: 'text-xp',
    claseBorde: 'border-xp/35',
  },
  vinculo: {
    Icono: Heart,
    claseIcono: 'text-vinculo',
    claseBorde: 'border-vinculo/35',
  },
  restauracion: {
    Icono: BookOpen,
    claseIcono: 'text-restauracion',
    claseBorde: 'border-restauracion/35',
  },
  racha: {
    Icono: Flame,
    claseIcono: 'text-racha',
    claseBorde: 'border-racha/35',
  },
};

/**
 * Muestra un recurso, bono o recompensa en modo chip compacto o tarjeta.
 * Aplica un micro-realce no intrusivo cuando el valor numérico aumenta.
 */
export function IndicadorRecurso({
  tipo,
  etiqueta,
  valor,
  subtexto,
  prefijo = '',
  sufijo = '',
  compacto = false,
  className = '',
}: PropiedadesIndicadorRecurso) {
  const { Icono, claseIcono, claseBorde } = CONFIG_POR_TIPO[tipo];
  const reducirMovimiento = useReducedMotion();
  const [alcanceValor, animar] = useAnimate();
  const valorNormalizado =
    typeof valor === 'number'
      ? Math.max(0, Number.isFinite(valor) ? valor : 0)
      : valor;
  const valorPrevioRef = useRef<number | null>(
    typeof valorNormalizado === 'number' ? valorNormalizado : null,
  );

  useEffect(() => {
    if (typeof valorNormalizado !== 'number') {
      valorPrevioRef.current = null;
      return;
    }

    const previo = valorPrevioRef.current;
    valorPrevioRef.current = valorNormalizado;

    if (
      previo !== null &&
      valorNormalizado > previo &&
      !reducirMovimiento &&
      alcanceValor.current
    ) {
      void animar(
        alcanceValor.current,
        { scale: [1, 1.12, 1], opacity: [0.8, 1, 1] },
        { duration: 0.28, ease: 'easeOut' },
      );
    }
  }, [valorNormalizado, reducirMovimiento, animar, alcanceValor]);

  const textoValor = `${prefijo}${valorNormalizado}${sufijo}`;

  if (compacto) {
    return (
      <span
        className={[
          'inline-flex items-center gap-1.5 rounded-lg border bg-superficie-alt px-2.5 py-1 text-xs leading-tight text-texto',
          claseBorde,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Icono className={`h-3.5 w-3.5 shrink-0 ${claseIcono}`} aria-hidden={true} />
        <motion.span
          ref={alcanceValor}
          className="font-semibold tabular-nums"
        >
          {textoValor}
        </motion.span>
        <span className="text-texto-secundario">{etiqueta}</span>
      </span>
    );
  }

  return (
    <div
      className={[
        'flex items-center gap-3 rounded-xl border bg-superficie p-3.5',
        claseBorde,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie-alt">
        <Icono className={`h-5 w-5 ${claseIcono}`} aria-hidden={true} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-texto-secundario">{etiqueta}</p>
        <motion.p
          ref={alcanceValor}
          className="text-lg font-bold leading-snug tabular-nums text-texto"
        >
          {textoValor}
        </motion.p>
        {subtexto ? (
          <p className="text-xs text-texto-secundario">{subtexto}</p>
        ) : null}
      </div>
    </div>
  );
}
