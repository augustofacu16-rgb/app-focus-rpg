import type { ReactNode } from 'react';

interface PropiedadesEncabezadoVista {
  titulo: string;
  descripcion?: string;
  acciones?: ReactNode;
}

/** Encabezado semántico uniforme para cada vista principal. */
export function EncabezadoVista({
  titulo,
  descripcion,
  acciones,
}: PropiedadesEncabezadoVista) {
  return (
    <header className="mb-6 flex flex-col gap-3 border-b border-borde pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto sm:text-3xl">
          {titulo}
        </h1>
        {descripcion ? (
          <p className="text-sm text-texto-secundario">{descripcion}</p>
        ) : null}
      </div>
      {acciones ? <div className="flex shrink-0 flex-wrap gap-2">{acciones}</div> : null}
    </header>
  );
}
