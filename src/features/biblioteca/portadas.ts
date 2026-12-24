import edificiosContenido from '../../content/edificios.json';
import { formatearFechaDDMMAAAA } from '../../domain/fechas';
import type { EstadoVisualEdificio, RegistroLectura } from '../../domain/tipos';

/** Portada SVG predefinida disponible en el alta y edición de libros. */
export interface PortadaBase {
  id: string;
  nombre: string;
  dataUrl: string;
}

function crearDataUrlPortadaSvg(
  fondoPrincipal: string,
  fondoLomo: string,
  detalle: string,
  etiqueta: string,
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 360" width="240" height="360">
  <rect width="240" height="360" rx="12" fill="${fondoPrincipal}"/>
  <rect width="26" height="360" rx="6" fill="${fondoLomo}"/>
  <rect x="44" y="42" width="166" height="276" rx="8" fill="none" stroke="${detalle}" stroke-width="3" stroke-opacity="0.7"/>
  <circle cx="127" cy="145" r="42" fill="${detalle}" fill-opacity="0.18" stroke="${detalle}" stroke-width="2.5"/>
  <path d="M107 156 L127 122 L147 156 Z" fill="none" stroke="${detalle}" stroke-width="2.5" stroke-linejoin="round"/>
  <line x1="76" y1="224" x2="178" y2="224" stroke="${detalle}" stroke-width="3" stroke-linecap="round"/>
  <line x1="94" y1="244" x2="160" y2="244" stroke="${detalle}" stroke-width="2" stroke-opacity="0.75" stroke-linecap="round"/>
  <text x="127" y="294" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="${detalle}" letter-spacing="1.5">${etiqueta}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Catálogo de portadas base ligeras generadas localmente como DataURL SVG. */
export const PORTADAS_BASE: readonly PortadaBase[] = [
  {
    id: 'archivo',
    nombre: 'Azul Archivo',
    dataUrl: crearDataUrlPortadaSvg('#1e3a5f', '#122640', '#e0f2fe', 'ARCHIVO'),
  },
  {
    id: 'bosque',
    nombre: 'Verde Bosque',
    dataUrl: crearDataUrlPortadaSvg('#14532d', '#0b321b', '#dcfce7', 'CRÓNICA'),
  },
  {
    id: 'borgona',
    nombre: 'Borgoña Antiguo',
    dataUrl: crearDataUrlPortadaSvg('#6b1f2a', '#421219', '#fce7f3', 'TOMO'),
  },
  {
    id: 'pergamino',
    nombre: 'Ámbar Pergamino',
    dataUrl: crearDataUrlPortadaSvg('#78350f', '#451a03', '#fef3c7', 'CÓDICE'),
  },
];

/** Valida que una URL de portada sea `https://` o un DataURL de imagen válido. */
export function esUrlPortadaValida(valor: string): boolean {
  const limpio = valor.trim();
  if (!limpio) {
    return false;
  }
  if (limpio.startsWith('data:image/')) {
    return true;
  }
  try {
    const url = new URL(limpio);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Determina si la portada es una URL `https://` externa (no DataURL). */
export function esUrlExternaPortada(valor: string): boolean {
  try {
    const url = new URL(valor.trim());
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Comprueba si una cadena coincide con una de las portadas predefinidas. */
export function obtenerPortadaBasePorDataUrl(
  dataUrl: string,
): PortadaBase | undefined {
  return PORTADAS_BASE.find((item) => item.dataUrl === dataUrl);
}

/**
 * Redimensiona una imagen local a un ancho máximo (por defecto 240 px) usando `<canvas>`
 * y la exporta como DataURL ligera en `image/webp` (con respaldo a `image/jpeg`).
 */
export async function redimensionarImagenPortada(
  archivo: File,
  maxAncho = 240,
): Promise<string> {
  if (!archivo.type.startsWith('image/')) {
    throw new Error('Seleccioná un archivo de imagen válido (JPG, PNG, WebP).');
  }

  const urlTemporal = URL.createObjectURL(archivo);
  try {
    const imagen = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error('No se pudo leer la imagen seleccionada.'));
      img.src = urlTemporal;
    });

    const anchoOriginal = imagen.naturalWidth || imagen.width;
    const altoOriginal = imagen.naturalHeight || imagen.height;
    if (anchoOriginal <= 0 || altoOriginal <= 0) {
      throw new Error('La imagen seleccionada no tiene dimensiones válidas.');
    }

    const escala = anchoOriginal > maxAncho ? maxAncho / anchoOriginal : 1;
    const anchoDestino = Math.max(1, Math.round(anchoOriginal * escala));
    const altoDestino = Math.max(1, Math.round(altoOriginal * escala));

    const canvas = document.createElement('canvas');
    canvas.width = anchoDestino;
    canvas.height = altoDestino;

    const contexto = canvas.getContext('2d');
    if (!contexto) {
      throw new Error('No se pudo procesar la imagen en este navegador.');
    }

    contexto.drawImage(imagen, 0, 0, anchoDestino, altoDestino);

    const dataUrlWebp = canvas.toDataURL('image/webp', 0.8);
    if (dataUrlWebp.startsWith('data:image/webp')) {
      return dataUrlWebp;
    }

    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(urlTemporal);
  }
}

const ETAPA_POR_ESTADO: Record<EstadoVisualEdificio, string> = {
  danada: '1/3',
  parcial: '2/3',
  recuperada: '3/3',
};

/** Obtiene la etiqueta legible, etapa y fondo del estado visual de la biblioteca desde contenido. */
export function obtenerInfoEstadoBiblioteca(estado: EstadoVisualEdificio): {
  etiqueta: string;
  etapa: string;
  fondo?: string;
} {
  const definicion = edificiosContenido.find(
    (edificio) => edificio.id === 'biblioteca',
  );
  const info = definicion?.estados[estado];
  return {
    etiqueta: info?.etiqueta ?? estado,
    etapa: ETAPA_POR_ESTADO[estado],
    fondo: info?.fondo,
  };
}

/** Ordena sesiones de lectura de más reciente a más antigua sin mutar el arreglo original. */
export function ordenarSesionesPorReciente(
  sesiones: RegistroLectura[],
): RegistroLectura[] {
  return sesiones.toSorted((a, b) => {
    if (a.fecha !== b.fecha) {
      return b.fecha.localeCompare(a.fecha);
    }
    const tiempoA = a.creadoEn ?? 0;
    const tiempoB = b.creadoEn ?? 0;
    if (tiempoA !== tiempoB) {
      return tiempoB - tiempoA;
    }
    return (b.id ?? 0) - (a.id ?? 0);
  });
}

/** Convierte una fecha local `AAAA-MM-DD` a formato `DD/MM/AAAA`. */
export function formatearFechaLocalCorta(fechaISO: string): string {
  return formatearFechaDDMMAAAA(fechaISO) || fechaISO;
}

export interface CoordenadaHotspot {
  readonly left: string;
  readonly top: string;
}

/** Coordenadas porcentuales de los hotspots sobre el lienzo 16:9 de la Biblioteca. */
export const HOTSPOTS_BIBLIOTECA = {
  anadirLibro: { left: '40%', top: '49%' },
  libros: { left: '55%', top: '70%' },
} as const satisfies Record<string, CoordenadaHotspot>;
