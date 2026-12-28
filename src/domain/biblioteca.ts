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
  xpBiblioteca: number;
  xpBaseEtapa: number;
  xpObjetivoSiguiente: number | null;
}

function sanitizarNoNegativo(valor: number): number {
  return Number.isFinite(valor) ? Math.max(0, valor) : 0;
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

/**
 * Calcula la experiencia propia de restauración de la biblioteca a partir
 * de los minutos leídos, páginas leídas totales y libros completados (DEC-10).
 */
export function calcularXpBiblioteca(
  minutosLectura: number,
  paginasLeidasTotales: number,
  librosCompletados: number,
  config = balance.biblioteca,
): number {
  const minutosSeguros = sanitizarNoNegativo(minutosLectura);
  const paginasSeguras = sanitizarNoNegativo(paginasLeidasTotales);
  const librosSeguros = sanitizarNoNegativo(librosCompletados);

  return Math.round(
    minutosSeguros * config.xp.porMinuto +
      paginasSeguras * config.xp.porPagina +
      librosSeguros * config.xp.bonoLibroCompletado,
  );
}

/** Calcula el estado visual y el avance hacia el próximo hito de restauración de la biblioteca. */
export function calcularEstadoBiblioteca(
  minutosLectura: number,
  librosCompletados: number,
  config = balance.biblioteca,
  paginasLeidasTotales = 0,
): EstadoRestauracionBiblioteca {
  const minutosSeguros = sanitizarNoNegativo(minutosLectura);
  const librosSeguros = sanitizarNoNegativo(librosCompletados);
  const paginasSeguras = sanitizarNoNegativo(paginasLeidasTotales);

  const minutosEfectivos =
    minutosSeguros +
    librosSeguros * config.bonificacionLibroCompletado.minutosEquivalentes;
  const xpBiblioteca = calcularXpBiblioteca(
    minutosSeguros,
    paginasSeguras,
    librosSeguros,
    config,
  );

  const { parcial, recuperada } = config.umbrales;
  const { umbralParcial, umbralRecuperada } = config.xp;

  if (xpBiblioteca >= umbralRecuperada) {
    return {
      estadoVisual: 'recuperada',
      minutosEfectivos,
      siguienteEstado: null,
      minutosObjetivoSiguiente: null,
      librosObjetivoSiguiente: null,
      porcentajeProgreso: 100,
      xpBiblioteca,
      xpBaseEtapa: umbralRecuperada,
      xpObjetivoSiguiente: null,
    };
  }

  if (xpBiblioteca >= umbralParcial) {
    return {
      estadoVisual: 'parcial',
      minutosEfectivos,
      siguienteEstado: 'recuperada',
      minutosObjetivoSiguiente: recuperada.minutos,
      librosObjetivoSiguiente: recuperada.libros,
      porcentajeProgreso: calcularPorcentajeRelativo(
        xpBiblioteca,
        umbralParcial,
        umbralRecuperada,
      ),
      xpBiblioteca,
      xpBaseEtapa: umbralParcial,
      xpObjetivoSiguiente: umbralRecuperada,
    };
  }

  return {
    estadoVisual: 'danada',
    minutosEfectivos,
    siguienteEstado: 'parcial',
    minutosObjetivoSiguiente: parcial.minutos,
    librosObjetivoSiguiente: parcial.libros,
    porcentajeProgreso: calcularPorcentajeRelativo(
      xpBiblioteca,
      0,
      umbralParcial,
    ),
    xpBiblioteca,
    xpBaseEtapa: 0,
    xpObjetivoSiguiente: umbralParcial,
  };
}
