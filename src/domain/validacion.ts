/** Límites máximos de caracteres permitidos por campo de texto en la aplicación. */
export const LIMITES_TEXTO = {
  nombreJugador: 40,
  tituloMision: 120,
  actividadExpedicion: 120,
  tituloLibro: 120,
  autorLibro: 80,
  capitulo: 80,
  notaFinal: 500,
  reflexionSesion: 600,
  urlPortada: 2000,
} as const;

/** Caracteres de control ASCII excepto tabulación (\t) y salto de línea (\n). */
// eslint-disable-next-line no-control-regex
const PATRON_CARACTERES_CONTROL = /[\x00-\x08\x0B-\x1F\x7F]/;

/** Todos los caracteres de control ASCII, incluidos tabulación, retorno de carro y salto de línea. */
// eslint-disable-next-line no-control-regex
const PATRON_CARACTERES_CONTROL_ESTRICTO = /[\x00-\x1F\x7F]/;

export interface OpcionesValidacionTexto {
  max: number;
  etiqueta: string;
  requerido?: boolean;
}

export interface ResultadoValidacionTexto {
  ok: boolean;
  valorLimpio: string;
  error?: string;
}

/**
 * Normaliza un campo de texto con `.trim()`, rechaza caracteres de control
 * (salvo `\n` y `\t`) y valida obligatoriedad y longitud máxima.
 */
export function validarTextoCampo(
  valor: string,
  opciones: OpcionesValidacionTexto,
): ResultadoValidacionTexto {
  const textoCrudo = typeof valor === 'string' ? valor : '';
  const valorLimpio = textoCrudo.trim();

  if (PATRON_CARACTERES_CONTROL.test(valorLimpio)) {
    return {
      ok: false,
      valorLimpio,
      error: `El campo ${opciones.etiqueta} contiene caracteres de control no permitidos.`,
    };
  }

  if (opciones.requerido && valorLimpio.length === 0) {
    return {
      ok: false,
      valorLimpio,
      error: `El campo ${opciones.etiqueta} es obligatorio.`,
    };
  }

  if (valorLimpio.length > opciones.max) {
    return {
      ok: false,
      valorLimpio,
      error: `El campo ${opciones.etiqueta} no puede superar los ${opciones.max} caracteres (tiene ${valorLimpio.length}).`,
    };
  }

  return {
    ok: true,
    valorLimpio,
  };
}

/**
 * Normaliza con `.trim()` y valida el nombre del protagonista (una línea,
 * sin caracteres de control ASCII, no vacío y hasta `LIMITES_TEXTO.nombreJugador`).
 */
export function validarNombreJugador(valor: string): ResultadoValidacionTexto {
  const textoCrudo = typeof valor === 'string' ? valor : '';
  const valorLimpio = textoCrudo.trim();

  if (PATRON_CARACTERES_CONTROL_ESTRICTO.test(valorLimpio)) {
    return {
      ok: false,
      valorLimpio,
      error:
        'El nombre del protagonista contiene caracteres de control no permitidos.',
    };
  }

  if (valorLimpio.length === 0) {
    return {
      ok: false,
      valorLimpio,
      error: 'Ingresá tu nombre para continuar.',
    };
  }

  if (valorLimpio.length > LIMITES_TEXTO.nombreJugador) {
    return {
      ok: false,
      valorLimpio,
      error: `El nombre del protagonista no puede superar los ${LIMITES_TEXTO.nombreJugador} caracteres (tiene ${valorLimpio.length}).`,
    };
  }

  return {
    ok: true,
    valorLimpio,
  };
}

export interface OpcionesValidacionNumero {
  min: number;
  max?: number;
  entero?: boolean;
  etiqueta: string;
  permitirVacioComoCero?: boolean;
}

export interface ResultadoValidacionNumero {
  ok: boolean;
  numero?: number;
  error?: string;
}

/**
 * Valida un campo numérico rechazando explícitamente negativos, valores no finitos
 * (`NaN`, `Infinity`), decimales cuando se requiere entero, y límites `min`/`max`.
 */
export function validarNumeroCampo(
  valor: string | number,
  opciones: OpcionesValidacionNumero,
): ResultadoValidacionNumero {
  let numero: number;

  if (typeof valor === 'string') {
    const texto = valor.trim();
    if (texto === '') {
      if (opciones.permitirVacioComoCero) {
        numero = 0;
      } else {
        return {
          ok: false,
          error: `Ingresá un número válido en ${opciones.etiqueta}.`,
        };
      }
    } else {
      numero = Number(texto);
    }
  } else {
    numero = valor;
  }

  if (!Number.isFinite(numero)) {
    return {
      ok: false,
      error: `Ingresá un número válido en ${opciones.etiqueta}.`,
    };
  }

  if (numero < 0) {
    return {
      ok: false,
      error: `No se permiten números negativos en ${opciones.etiqueta}.`,
    };
  }

  const requiereEntero = opciones.entero ?? true;
  if (requiereEntero && !Number.isInteger(numero)) {
    return {
      ok: false,
      error: `Ingresá un número entero válido en ${opciones.etiqueta}.`,
    };
  }

  if (numero < opciones.min) {
    return {
      ok: false,
      error: `El valor de ${opciones.etiqueta} debe ser al menos ${opciones.min}.`,
    };
  }

  if (opciones.max !== undefined && numero > opciones.max) {
    return {
      ok: false,
      error: `El valor de ${opciones.etiqueta} no puede superar ${opciones.max}.`,
    };
  }

  return {
    ok: true,
    numero: Object.is(numero, -0) ? 0 : numero,
  };
}
