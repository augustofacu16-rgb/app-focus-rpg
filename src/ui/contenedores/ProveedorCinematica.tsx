import { useLiveQuery } from 'dexie-react-hooks';
import {
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import cinematicasContenido from '../../content/cinematicas.json';
import { db } from '../../db/baseDatos';
import { marcarEventosVistos } from '../../db/operaciones';
import {
  type Cinematica,
  obtenerIdEventoCinematica,
  validarCinematica,
} from '../../domain/cinematicas';
import {
  ContextoCinematica,
  type OpcionesReproducirCinematica,
} from './contextoCinematica';
import {
  type MotivoCierreCinematica,
  ReproductorCinematica,
} from './ReproductorCinematica';

function cargarCatalogoCinematicas(): readonly Cinematica[] {
  if (!Array.isArray(cinematicasContenido)) {
    console.warn(
      'El catálogo de cinemáticas no tiene un formato de arreglo válido.',
    );
    return [];
  }

  const validas: Cinematica[] = [];
  for (const entrada of cinematicasContenido) {
    const candidata = entrada as Cinematica;
    const resultado = validarCinematica(candidata);
    if (resultado.valida) {
      validas.push(candidata);
    } else {
      console.warn(
        `Se ignoró una cinemática inválida ("${candidata?.id ?? 'sin-id'}"): ${resultado.errores.join(' ')}`,
      );
    }
  }
  return validas;
}

const CATALOGO_CINEMATICAS_VALIDAS = cargarCatalogoCinematicas();

interface PropiedadesProveedorCinematica {
  children: ReactNode;
}

/** Proveedor global que gestiona el catálogo, persistencia de vistas y montaje del reproductor. */
export function ProveedorCinematica({
  children,
}: PropiedadesProveedorCinematica) {
  const estadoJugador = useLiveQuery(() => db.estadoJugador.get('principal'));
  const [cinematicaActiva, setCinematicaActiva] = useState<Cinematica | null>(
    null,
  );
  const callbackFinalizarRef = useRef<
    ((motivo: MotivoCierreCinematica) => void) | undefined
  >(undefined);

  const nombreJugador = (
    estadoJugador as { nombreJugador?: string } | undefined
  )?.nombreJugador;
  const eventosVistosIds = estadoJugador?.eventosVistosIds;

  const reproducirCinematica = useCallback(
    (id: string, opciones?: OpcionesReproducirCinematica): boolean => {
      const encontrada = CATALOGO_CINEMATICAS_VALIDAS.find(
        (item) => item.id === id,
      );
      if (!encontrada) {
        console.warn(`No se encontró la cinemática solicitada: "${id}".`);
        return false;
      }

      if (!encontrada.repetible && !opciones?.forzar) {
        const eventoId = obtenerIdEventoCinematica(encontrada.id);
        if (eventosVistosIds?.includes(eventoId)) {
          return false;
        }
      }

      callbackFinalizarRef.current = opciones?.onFinalizar;
      setCinematicaActiva(encontrada);
      return true;
    },
    [eventosVistosIds],
  );

  const cerrarCinematica = useCallback(() => {
    setCinematicaActiva(null);
  }, []);

  const manejarFinalizar = useCallback(
    (motivo: MotivoCierreCinematica) => {
      const actual = cinematicaActiva;
      const callback = callbackFinalizarRef.current;
      callbackFinalizarRef.current = undefined;
      setCinematicaActiva(null);

      if (actual && !actual.repetible) {
        void marcarEventosVistos([obtenerIdEventoCinematica(actual.id)]);
      }

      callback?.(motivo);
    },
    [cinematicaActiva],
  );

  const valorContexto = useMemo(
    () => ({
      reproducirCinematica,
      cerrarCinematica,
      cinematicaActiva,
      cinematicasDisponibles: CATALOGO_CINEMATICAS_VALIDAS,
    }),
    [reproducirCinematica, cerrarCinematica, cinematicaActiva],
  );

  return (
    <ContextoCinematica.Provider value={valorContexto}>
      {children}
      <ReproductorCinematica
        cinematica={cinematicaActiva}
        nombreJugador={nombreJugador}
        onFinalizar={manejarFinalizar}
      />
    </ContextoCinematica.Provider>
  );
}
