import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';

interface PropiedadesDialogoModal {
  abierto: boolean;
  titulo: string;
  descripcion?: string;
  onCerrar: () => void;
  children: ReactNode;
  className?: string;
  cerrarAlClickFuera?: boolean;
}

/** Diálogo modal basado en el elemento `<dialog>` nativo de HTML. */
export function DialogoModal({
  abierto,
  titulo,
  descripcion,
  onCerrar,
  children,
  className = '',
  cerrarAlClickFuera = false,
}: PropiedadesDialogoModal) {
  const refDialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idDescripcion = useId();

  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!dialogo) {
      return;
    }

    if (abierto && !dialogo.open) {
      dialogo.showModal();
    } else if (!abierto && dialogo.open) {
      dialogo.close();
    }
  }, [abierto]);

  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!dialogo || !abierto || !cerrarAlClickFuera) {
      return;
    }
    if ('closedBy' in HTMLDialogElement.prototype) {
      return;
    }

    let inicioFuera = false;

    const estaFuera = (evento: PointerEvent) => {
      const rect = dialogo.getBoundingClientRect();
      return (
        evento.clientX < rect.left ||
        evento.clientX > rect.right ||
        evento.clientY < rect.top ||
        evento.clientY > rect.bottom
      );
    };

    const manejarPointerDown = (evento: PointerEvent) => {
      inicioFuera = estaFuera(evento);
    };

    const manejarPointerUp = (evento: PointerEvent) => {
      if (inicioFuera && estaFuera(evento)) {
        dialogo.close();
      }
      inicioFuera = false;
    };

    dialogo.addEventListener('pointerdown', manejarPointerDown);
    dialogo.addEventListener('pointerup', manejarPointerUp);

    return () => {
      dialogo.removeEventListener('pointerdown', manejarPointerDown);
      dialogo.removeEventListener('pointerup', manejarPointerUp);
    };
  }, [abierto, cerrarAlClickFuera]);

  function manejarCierre() {
    const dialogo = refDialogo.current;
    if (dialogo) {
      dialogo.returnValue = '';
    }
    if (abierto) {
      onCerrar();
    }
  }

  return (
    <dialog
      ref={refDialogo}
      aria-labelledby={idTitulo}
      aria-describedby={descripcion ? idDescripcion : undefined}
      onClose={manejarCierre}
      {...({
        closedby: cerrarAlClickFuera ? 'any' : 'closerequest',
      } as Record<string, string>)}
      className={[
        'm-auto w-[min(92vw,34rem)] max-h-[88dvh] overflow-y-auto rounded-2xl border border-borde bg-superficie p-0 text-texto shadow-xl',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start justify-between gap-3 border-b border-borde px-5 py-4">
        <div className="min-w-0">
          <h2 id={idTitulo} className="text-lg font-semibold leading-snug">
            {titulo}
          </h2>
          {descripcion ? (
            <p
              id={idDescripcion}
              className="mt-1 text-sm text-texto-secundario"
            >
              {descripcion}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => refDialogo.current?.close()}
          aria-label="Cerrar diálogo"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie-alt text-texto hover:border-acento"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
