import { type CSSProperties, useId } from 'react';

/** Propiedades del selector simplificado de duración mediante deslizable nativo. */
export interface PropiedadesSelectorDuracionTemporizador {
  valorMinutos: number;
  onCambiarMinutos: (minutos: number) => void;
  leyenda: string;
  min?: number;
  max?: number;
  paso?: number;
}

/**
 * Selector accesible de duración en minutos basado únicamente en un
 * deslizable nativo `<input type="range">` y un `<output>` en vivo.
 */
export function SelectorDuracionTemporizador({
  valorMinutos,
  onCambiarMinutos,
  leyenda,
  min = 5,
  max = 180,
  paso = 5,
}: PropiedadesSelectorDuracionTemporizador) {
  const idSlider = useId();
  const valorSeguro = Math.min(
    max,
    Math.max(
      min,
      Number.isFinite(valorMinutos) ? Math.round(valorMinutos) : min,
    ),
  );

  return (
    <fieldset className="space-y-2.5 rounded-xl border border-borde bg-superficie-alt/50 p-4">
      <legend className="px-1 text-sm font-semibold text-texto">
        {leyenda}
      </legend>

      <output
        htmlFor={idSlider}
        aria-live="polite"
        className="block text-center text-3xl font-bold tracking-tight tabular-nums text-texto"
      >
        {valorSeguro} min
      </output>

      <div className="space-y-1">
        <label htmlFor={idSlider} className="sr-only">
          {leyenda} (en minutos)
        </label>
        <input
          id={idSlider}
          type="range"
          min={min}
          max={max}
          step={paso}
          value={valorSeguro}
          aria-valuetext={`${valorSeguro} minutos`}
          onChange={(e) => onCambiarMinutos(Number(e.target.value))}
          className="slider-duracion"
          style={
            {
              '--attr-min': String(min),
              '--attr-max': String(max),
              '--control-value': String(valorSeguro),
            } as CSSProperties
          }
        />
        <div className="flex justify-between text-[11px] tabular-nums text-texto-secundario">
          <span>{min} min</span>
          <span>{max} min</span>
        </div>
      </div>
    </fieldset>
  );
}
