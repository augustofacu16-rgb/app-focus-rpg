import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Heart,
  Info,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  type ComponentType,
  type FocusEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  type AvisoFlotanteItem,
  ContextoAvisos,
  type NuevoAviso,
  reducirAvisos,
  type TonoAviso,
} from './sistemaAvisos';

const DURACION_DEFECTO_MS = 5500;

interface ConfiguracionTonoAviso {
  Icono: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  claseIcono: string;
  claseBorde: string;
}

const CONFIG_TONO: Record<TonoAviso, ConfiguracionTonoAviso> = {
  info: {
    Icono: Info,
    claseIcono: 'text-acento',
    claseBorde: 'border-s-acento',
  },
  exito: {
    Icono: CheckCircle2,
    claseIcono: 'text-restauracion',
    claseBorde: 'border-s-restauracion',
  },
  xp: {
    Icono: Sparkles,
    claseIcono: 'text-xp',
    claseBorde: 'border-s-xp',
  },
  vinculo: {
    Icono: Heart,
    claseIcono: 'text-vinculo',
    claseBorde: 'border-s-vinculo',
  },
  restauracion: {
    Icono: BookOpen,
    claseIcono: 'text-restauracion',
    claseBorde: 'border-s-restauracion',
  },
  alerta: {
    Icono: AlertCircle,
    claseIcono: 'text-racha',
    claseBorde: 'border-s-racha',
  },
  error: {
    Icono: AlertTriangle,
    claseIcono: 'text-red-700 dark:text-red-400',
    claseBorde: 'border-s-red-600 dark:border-s-red-400',
  },
};

interface PropiedadesAvisoFlotante {
  aviso: AvisoFlotanteItem;
  onCerrar: (id: string) => void;
}

/** Tarjeta individual de aviso flotante con autocierre pausable en hover y foco. */
export function AvisoFlotante({ aviso, onCerrar }: PropiedadesAvisoFlotante) {
  const { Icono, claseIcono, claseBorde } = CONFIG_TONO[aviso.tono];
  const reducirMovimiento = useReducedMotion();
  const [pausadoPuntero, setPausadoPuntero] = useState(false);
  const [pausadoFoco, setPausadoFoco] = useState(false);
  const restanteMsRef = useRef(aviso.duracionMs);
  const inicioMsRef = useRef<number | null>(null);

  const pausado = pausadoPuntero || pausadoFoco;

  useEffect(() => {
    if (aviso.duracionMs <= 0 || pausado) {
      return;
    }

    const restante = Math.max(0, restanteMsRef.current);
    inicioMsRef.current = Date.now();

    const temporizador = window.setTimeout(() => {
      onCerrar(aviso.id);
    }, restante);

    return () => {
      window.clearTimeout(temporizador);
      if (inicioMsRef.current !== null) {
        restanteMsRef.current = Math.max(
          0,
          restanteMsRef.current - (Date.now() - inicioMsRef.current),
        );
        inicioMsRef.current = null;
      }
    };
  }, [aviso.duracionMs, aviso.id, onCerrar, pausado]);

  function manejarBlur(evento: FocusEvent<HTMLDivElement>) {
    if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) {
      setPausadoFoco(false);
    }
  }

  return (
    <motion.div
      layout
      data-tono={aviso.tono}
      onPointerEnter={() => setPausadoPuntero(true)}
      onPointerLeave={() => setPausadoPuntero(false)}
      onFocusCapture={() => setPausadoFoco(true)}
      onBlurCapture={manejarBlur}
      initial={reducirMovimiento ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducirMovimiento ? { opacity: 0 } : { opacity: 0, y: 8 }}
      transition={
        reducirMovimiento
          ? { duration: 0 }
          : { duration: 0.2, ease: 'easeOut' }
      }
      style={{ boxShadow: 'var(--sombra-elevada)' }}
      className={[
        'pointer-events-auto flex items-start gap-3 rounded-xl border border-borde-aviso border-s-4 bg-aviso p-3.5 text-texto',
        claseBorde,
      ].join(' ')}
    >
      <Icono className={`mt-0.5 h-5 w-5 shrink-0 ${claseIcono}`} aria-hidden={true} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-semibold leading-snug text-texto break-words">
          {aviso.titulo}
        </p>
        {aviso.detalle ? (
          <p className="text-xs leading-relaxed text-texto-secundario break-words">
            {aviso.detalle}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onCerrar(aviso.id)}
        aria-label="Cerrar aviso"
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie-alt text-texto hover:border-acento"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </motion.div>
  );
}

interface PropiedadesProveedorAvisos {
  children: ReactNode;
}

/**
 * Proveedor global de avisos flotantes no bloqueantes.
 * Mantiene una región viva pre-montada y evita tapar la barra de navegación móvil.
 */
export function ProveedorAvisos({ children }: PropiedadesProveedorAvisos) {
  const [avisos, despachar] = useReducer(reducirAvisos, []);
  const contadorRef = useRef(0);
  const contenedorRef = useRef<HTMLElement | null>(null);

  const cerrarAviso = useCallback((id: string) => {
    despachar({ tipo: 'cerrar', id });
  }, []);

  const limpiarAvisos = useCallback(() => {
    despachar({ tipo: 'limpiar' });
  }, []);

  const mostrarAviso = useCallback((nuevo: NuevoAviso): string => {
    contadorRef.current += 1;
    const id = `aviso-${contadorRef.current}`;
    const tono = nuevo.tono ?? 'info';
    const duracionPorDefecto = tono === 'error' ? 0 : DURACION_DEFECTO_MS;
    despachar({
      tipo: 'agregar',
      aviso: {
        id,
        titulo: nuevo.titulo,
        detalle: nuevo.detalle,
        tono,
        duracionMs: nuevo.duracionMs ?? duracionPorDefecto,
      },
    });
    return id;
  }, []);

  useEffect(() => {
    const el = contenedorRef.current;
    if (!el) return;

    if (avisos.length === 0) {
      if (typeof el.hidePopover === 'function') {
        try {
          if (el.matches?.(':popover-open')) {
            el.hidePopover();
          }
        } catch {
          // Ignorar en entornos sin soporte completo de Popover API
        }
      }
      return;
    }

    if (typeof el.showPopover === 'function') {
      try {
        if (
          el.matches?.(':popover-open') &&
          typeof el.hidePopover === 'function'
        ) {
          el.hidePopover();
        }
        el.showPopover();
      } catch {
        // Ignorar en entornos sin soporte completo de Popover API
      }
    }
  }, [avisos]);

  const valorContexto = useMemo(
    () => ({
      avisos,
      mostrarAviso,
      cerrarAviso,
      limpiarAvisos,
    }),
    [avisos, mostrarAviso, cerrarAviso, limpiarAvisos],
  );

  const esTonoAsertivo = (tono: TonoAviso) =>
    tono === 'error' || tono === 'alerta';
  const ultimoAvisoAsertivo = [...avisos]
    .reverse()
    .find((aviso) => esTonoAsertivo(aviso.tono));
  const ultimoAvisoCortes = [...avisos]
    .reverse()
    .find((aviso) => !esTonoAsertivo(aviso.tono));

  const formatearAnuncio = (aviso?: AvisoFlotanteItem) =>
    aviso
      ? aviso.detalle
        ? `${aviso.titulo}. ${aviso.detalle}`
        : aviso.titulo
      : '';

  return (
    <ContextoAvisos.Provider value={valorContexto}>
      {children}
      <section
        ref={contenedorRef}
        popover="manual"
        aria-label="Notificaciones de progreso"
        className="pointer-events-none fixed inset-x-4 top-auto bottom-[calc(var(--barra-movil-alto)+env(safe-area-inset-bottom,0px)+0.75rem)] z-40 m-0 flex flex-col items-stretch gap-2 border-0 bg-transparent p-0 sm:inset-x-auto sm:right-4 sm:w-[min(92vw,24rem)] md:right-6 md:bottom-6"
      >
        <div
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="sr-only"
        >
          {formatearAnuncio(ultimoAvisoAsertivo)}
        </div>
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {formatearAnuncio(ultimoAvisoCortes)}
        </div>
        <AnimatePresence initial={false}>
          {avisos.map((aviso) => (
            <AvisoFlotante
              key={aviso.id}
              aviso={aviso}
              onCerrar={cerrarAviso}
            />
          ))}
        </AnimatePresence>
      </section>
    </ContextoAvisos.Provider>
  );
}
