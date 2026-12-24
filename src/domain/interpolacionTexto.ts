/** Nombre por defecto cuando el jugador aún no configuró un nombre propio. */
export const RESPALDO_NOMBRE_JUGADOR = 'Aventurero/a';

/** Marcador sustituible por el nombre del protagonista en textos de diálogo o cinemática. */
export const MARCADOR_NOMBRE_JUGADOR = '{{nombreJugador}}';

/**
 * Reemplaza todas las apariciones de `{{nombreJugador}}` usando reemplazo literal
 * seguro (sin interpretar patrones `$` especiales) y respaldo ante nombres vacíos.
 */
export function interpolarNombreJugador(
  texto: string,
  nombreJugador?: string,
  respaldo = RESPALDO_NOMBRE_JUGADOR,
): string {
  const nombreLimpio = typeof nombreJugador === 'string' ? nombreJugador.trim() : '';
  const respaldoLimpio =
    typeof respaldo === 'string' && respaldo.trim().length > 0
      ? respaldo.trim()
      : RESPALDO_NOMBRE_JUGADOR;
  const nombreSeguro = nombreLimpio.length > 0 ? nombreLimpio : respaldoLimpio;

  // Se pasa función de reemplazo para evitar que secuencias como `$&` o `$$` se interpreten como patrones.
  return texto.replaceAll(MARCADOR_NOMBRE_JUGADOR, () => nombreSeguro);
}
