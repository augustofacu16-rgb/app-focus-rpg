/** Resuelve la ruta pública de un fondo de escena dentro de `/assets/fondos/`. */
export function resolverRutaFondo(fondo?: string): string | null {
  const limpio = fondo?.trim();
  if (!limpio) {
    return null;
  }

  if (
    limpio.startsWith('/') ||
    limpio.startsWith('http://') ||
    limpio.startsWith('https://') ||
    limpio.startsWith('data:')
  ) {
    return limpio;
  }

  return `/assets/fondos/${limpio}`;
}

/**
 * Construye la lista ordenada de candidatos de sprite para un personaje,
 * priorizando la variante con expresión y cayendo de vuelta al sprite base.
 */
export function resolverCandidatosSprite(
  sprite?: string,
  expresion?: string,
): string[] {
  const limpio = sprite?.trim();
  if (!limpio) {
    return [];
  }

  const rutaBase =
    limpio.startsWith('/') ||
    limpio.startsWith('http://') ||
    limpio.startsWith('https://') ||
    limpio.startsWith('data:')
      ? limpio
      : `/assets/personajes/${limpio}`;

  const expresionLimpia = expresion?.trim().toLowerCase().replace(/\s+/g, '_');
  if (!expresionLimpia || rutaBase.startsWith('data:')) {
    return [rutaBase];
  }

  const indicePunto = rutaBase.lastIndexOf('.');
  const indiceBarra = rutaBase.lastIndexOf('/');
  const tieneExtension = indicePunto > indiceBarra;

  const rutaExpresion = tieneExtension
    ? `${rutaBase.slice(0, indicePunto)}_${expresionLimpia}${rutaBase.slice(indicePunto)}`
    : `${rutaBase}_${expresionLimpia}`;

  return rutaExpresion === rutaBase ? [rutaBase] : [rutaExpresion, rutaBase];
}

/** Formatea el texto de estado de un edificio agregando la etapa si está definida. */
export function formatearEstadoConEtapa(
  estadoTexto: string,
  etapa?: string,
): string {
  const etapaLimpia = etapa?.trim();
  return etapaLimpia ? `${estadoTexto} (${etapaLimpia})` : estadoTexto;
}
