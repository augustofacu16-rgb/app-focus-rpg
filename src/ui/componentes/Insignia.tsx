import type { ReactNode } from 'react';

type TonoInsignia = 'neutro' | 'acento' | 'xp' | 'vinculo' | 'restauracion';

interface PropiedadesInsignia {
  children: ReactNode;
  tono?: TonoInsignia;
  className?: string;
}

const CLASES_TONO: Record<TonoInsignia, string> = {
  neutro: 'border-borde bg-superficie-alt text-texto',
  acento: 'border-acento bg-superficie-alt text-acento',
  xp: 'border-xp/40 bg-superficie-alt text-texto',
  vinculo: 'border-vinculo/40 bg-superficie-alt text-texto',
  restauracion: 'border-restauracion/40 bg-superficie-alt text-texto',
};

/** Etiqueta compacta para estados, niveles o categorías. */
export function Insignia({
  children,
  tono = 'neutro',
  className = '',
}: PropiedadesInsignia) {
  return (
    <span
      className={[
        'inline-flex max-w-full items-center rounded-md border px-2 py-0.5 text-xs font-medium leading-tight break-words',
        CLASES_TONO[tono],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}
