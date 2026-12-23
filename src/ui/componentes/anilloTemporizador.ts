/** Parámetros geométricos SVG para el anillo de progreso del temporizador. */
export interface GeometriaAnillo {
  radio: number;
  circunferencia: number;
  progresoNormalizado: number;
  desplazamientoTrazo: number;
}

/** Calcula radio, circunferencia y desplazamiento de trazo acotados a [0, 1]. */
export function calcularGeometriaAnillo(
  valor: number,
  maximo: number,
  tamanoPx: number,
  grosorPx: number,
): GeometriaAnillo {
  const tamanoSeguro = Math.max(0, Number.isFinite(tamanoPx) ? tamanoPx : 0);
  const grosorSeguro = Math.max(0, Number.isFinite(grosorPx) ? grosorPx : 0);
  const radio = Math.max(0, (tamanoSeguro - grosorSeguro) / 2);
  const circunferencia = 2 * Math.PI * radio;

  const valorSeguro = Number.isFinite(valor) ? valor : 0;
  const maximoSeguro = Number.isFinite(maximo) ? maximo : 0;
  const progresoNormalizado =
    maximoSeguro > 0 ? Math.min(1, Math.max(0, valorSeguro / maximoSeguro)) : 0;
  const desplazamientoTrazo = circunferencia * (1 - progresoNormalizado);

  return {
    radio,
    circunferencia,
    progresoNormalizado,
    desplazamientoTrazo,
  };
}
