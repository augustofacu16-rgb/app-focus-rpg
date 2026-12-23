import { MessageSquare } from 'lucide-react';

interface PropiedadesCajaDialogo {
  hablante: string;
  texto: string;
  abiertoPorDefecto?: boolean;
}

/**
 * Contenedor estructural plegable para diálogos y guiones futuros.
 * Usa elementos nativos `<details>` y `<summary>`.
 */
export function CajaDialogo({
  hablante,
  texto,
  abiertoPorDefecto = true,
}: PropiedadesCajaDialogo) {
  return (
    <details
      open={abiertoPorDefecto}
      className="rounded-xl border border-borde bg-superficie"
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-texto select-none hover:bg-superficie-alt">
        <MessageSquare className="h-4 w-4 shrink-0 text-acento" aria-hidden="true" />
        <span>Diálogo — {hablante}</span>
      </summary>
      <div className="border-t border-borde px-4 py-3">
        <p className="text-sm leading-relaxed text-texto">{texto}</p>
      </div>
    </details>
  );
}
