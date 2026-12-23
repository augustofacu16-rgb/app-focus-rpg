import { AlertCircle } from 'lucide-react';

/** Propiedades del mensaje inline de error o validación de campo. */
export interface PropiedadesMensajeErrorCampo {
  id?: string;
  mensaje?: string | null;
  claseExtra?: string;
}

/**
 * Mensaje accesible de error inline para formularios y acciones fallidas.
 * No renderiza nada cuando `mensaje` está vacío o es nulo.
 */
export function MensajeErrorCampo({
  id,
  mensaje,
  claseExtra = '',
}: PropiedadesMensajeErrorCampo) {
  if (!mensaje) {
    return null;
  }

  return (
    <p
      id={id}
      role="alert"
      className={[
        'flex min-w-0 items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 break-words dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400',
        claseExtra,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 break-words">{mensaje}</span>
    </p>
  );
}
