import balance from '../content/balance.json';
import { esFechaISOValida } from './fechas';

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Resumen de constancia calculado con racha flexible que no castiga días de descanso. */
export interface ResumenRachaFlexible {
  rachaActual: number;
  mejorRacha: number;
  diasActivosTotales: number;
  enDescansoHoy: boolean;
  bonificacionPorcentaje: number;
}

function convertirADiaUTC(fechaISO: string): number {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);
  return Math.floor(Date.UTC(anio, mes - 1, dia) / MILISEGUNDOS_POR_DIA);
}

/**
 * Cuenta la cantidad de días activos dentro de la racha flexible más larga que termina
 * en `diaFin`, permitiendo hasta `maxDescansos` días sin actividad en cada ventana móvil
 * de 7 días contenida dentro de la racha.
 */
function contarDiasActivosEnRachaHasta(
  diasActivos: Set<number>,
  diaMinimo: number,
  diaFin: number,
  maxDescansos: number,
): number {
  const descansosEnVentana: number[] = [];
  let indiceInicio = 0;
  let cantidadActivos = 0;

  for (let dia = diaFin; dia >= diaMinimo; dia -= 1) {
    while (
      indiceInicio < descansosEnVentana.length &&
      descansosEnVentana[indiceInicio] - dia >= 7
    ) {
      indiceInicio += 1;
    }

    if (diasActivos.has(dia)) {
      cantidadActivos += 1;
    } else {
      descansosEnVentana.push(dia);
      if (descansosEnVentana.length - indiceInicio > maxDescansos) {
        break;
      }
    }
  }

  return cantidadActivos;
}

/**
 * Calcula la racha flexible considerando una tolerancia semanal de descanso (RN-02).
 * `rachaActual` y `mejorRacha` contabilizan los **días activos** dentro de cada tramo
 * válido, evitando inflar la racha con días de descanso.
 */
export function calcularRachaFlexible(
  fechasActivasISO: Iterable<string>,
  fechaReferenciaISO: string,
  config = balance.racha,
): ResumenRachaFlexible {
  const conjunto = new Set<string>();
  for (const fecha of fechasActivasISO) {
    if (esFechaISOValida(fecha) && fecha <= fechaReferenciaISO) {
      conjunto.add(fecha);
    }
  }

  const fechasOrdenadas = Array.from(conjunto).toSorted();
  const diasActivosTotales = fechasOrdenadas.length;
  const enDescansoHoy = !conjunto.has(fechaReferenciaISO);

  if (diasActivosTotales === 0 || !esFechaISOValida(fechaReferenciaISO)) {
    return {
      rachaActual: 0,
      mejorRacha: 0,
      diasActivosTotales,
      enDescansoHoy,
      bonificacionPorcentaje: 0,
    };
  }

  const maxDescansos = Math.max(0, Math.floor(config.diasDescansoPermitidosPorSemana));
  const diasOrdenados = fechasOrdenadas.map(convertirADiaUTC);
  const diasActivosSet = new Set<number>(diasOrdenados);
  const diaMinimo = diasOrdenados[0];
  const diaUltimoActivo = diasOrdenados[diasOrdenados.length - 1];
  const diaReferencia = convertirADiaUTC(fechaReferenciaISO);

  const rachaActual =
    diaReferencia - diaUltimoActivo > maxDescansos
      ? 0
      : contarDiasActivosEnRachaHasta(
          diasActivosSet,
          diaMinimo,
          diaReferencia,
          maxDescansos,
        );

  let mejorRacha = rachaActual;
  for (const diaActivo of diasOrdenados) {
    const longitud = contarDiasActivosEnRachaHasta(
      diasActivosSet,
      diaMinimo,
      diaActivo,
      maxDescansos,
    );
    if (longitud > mejorRacha) {
      mejorRacha = longitud;
    }
  }

  const bonificacionPorcentaje = Math.min(
    config.bonificacionMaximaPorcentaje,
    rachaActual,
  );

  return {
    rachaActual,
    mejorRacha,
    diasActivosTotales,
    enDescansoHoy,
    bonificacionPorcentaje,
  };
}
