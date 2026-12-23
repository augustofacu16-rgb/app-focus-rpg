import balance from '../content/balance.json';
import type { EstadoVisualEdificio } from './tipos';

/** Estado derivado de restauración visual y progreso de la biblioteca. */
export interface EstadoRestauracionBiblioteca {
  estadoVisual: EstadoVisualEdificio;
  minutosEfectivos: number;
  siguienteEstado: EstadoVisualEdificio | null;
  minutosObjetivoSiguiente: number | null;
  librosObjetivoSiguiente: number | null;
  porcentajeProgreso: number;
}

function calcularPorcentajeRelativo(
  valor: number,
  inicio: number,
  meta: number,
): number {
  if (meta <= inicio) {
    return 100;
  }
  const proporcion = (valor - inicio) / (meta - inicio);
  return Math.min(100, Math.max(0, Math.round(proporcion * 100)));
}

/** Calcula el estado visual y el avance hacia el próximo hito de restauración de la biblioteca. */
export function calcularEstadoBiblioteca(
  minutosLectura: number,
  librosCompletados: number,
  config = balance.biblioteca,
): EstadoRestauracionBiblioteca {
  const minutosSeguros = Math.max(0, minutosLectura);
  const librosSeguros = Math.max(0, librosCompletados);
  const minutosEfectivos =
    minutosSeguros +
    librosSeguros * config.bonificacionLibroCompletado.minutosEquivalentes;

  const { parcial, recuperada } = config.umbrales;

  if (
    minutosEfectivos >= recuperada.minutos ||
    librosSeguros >= recuperada.libros
  ) {
    return {
      estadoVisual: 'recuperada',
      minutosEfectivos,
      siguienteEstado: null,
      minutosObjetivoSiguiente: null,
      librosObjetivoSiguiente: null,
      porcentajeProgreso: 100,
    };
  }

  if (
    minutosEfectivos >= parcial.minutos ||
    librosSeguros >= parcial.libros
  ) {
    const progresoMinutos = calcularPorcentajeRelativo(
      minutosEfectivos,
      parcial.minutos,
      recuperada.minutos,
    );
    const progresoLibros = calcularPorcentajeRelativo(
      librosSeguros,
      parcial.libros,
      recuperada.libros,
    );

    return {
      estadoVisual: 'parcial',
      minutosEfectivos,
      siguienteEstado: 'recuperada',
      minutosObjetivoSiguiente: recuperada.minutos,
      librosObjetivoSiguiente: recuperada.libros,
      porcentajeProgreso: Math.max(progresoMinutos, progresoLibros),
    };
  }

  const progresoMinutos = calcularPorcentajeRelativo(
    minutosEfectivos,
    0,
    parcial.minutos,
  );
  const progresoLibros = calcularPorcentajeRelativo(
    librosSeguros,
    0,
    parcial.libros,
  );

  return {
    estadoVisual: 'danada',
    minutosEfectivos,
    siguienteEstado: 'parcial',
    minutosObjetivoSiguiente: parcial.minutos,
    librosObjetivoSiguiente: parcial.libros,
    porcentajeProgreso: Math.max(progresoMinutos, progresoLibros),
  };
}
