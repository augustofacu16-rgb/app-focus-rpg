import type { ReactNode } from 'react';

interface PropiedadesTarjeta {
  children: ReactNode;
  className?: string;
}

/** Contenedor neutro de superficie con borde y relleno consistente. */
export function Tarjeta({ children, className = '' }: PropiedadesTarjeta) {
  return (
    <div
      className={[
        'rounded-xl border border-borde bg-superficie p-4 sm:p-5',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}
