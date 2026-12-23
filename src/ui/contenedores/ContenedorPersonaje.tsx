import { useState, type ReactNode } from 'react';
import { Insignia } from '../componentes/Insignia';

interface PropiedadesContenedorPersonaje {
  nombre: string;
  rol: string;
  /** Nombre de archivo o ruta dentro de `/assets/personajes/`. */
  sprite?: string;
  children?: ReactNode;
}

function obtenerIniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

/**
 * Ficha estructural de personaje preparada para recibir sprites definitivos.
 * Mientras no exista la imagen, muestra las iniciales junto con el nombre y el rol.
 */
export function ContenedorPersonaje({
  nombre,
  rol,
  sprite,
  children,
}: PropiedadesContenedorPersonaje) {
  const [spriteFallido, setSpriteFallido] = useState<string | null>(null);
  const rutaSprite = sprite
    ? sprite.startsWith('/')
      ? sprite
      : `/assets/personajes/${sprite}`
    : null;
  const mostrarSprite = rutaSprite !== null && spriteFallido !== rutaSprite;

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-borde bg-superficie p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-borde bg-superficie-alt text-lg font-bold text-texto">
          {mostrarSprite ? (
            <img
              src={rutaSprite}
              alt={nombre}
              className="h-full w-full object-cover"
              onError={() => setSpriteFallido(rutaSprite)}
            />
          ) : (
            <span aria-hidden="true">{obtenerIniciales(nombre)}</span>
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-semibold leading-tight text-texto">
            {nombre}
          </h3>
          <Insignia tono="neutro">{rol}</Insignia>
        </div>
      </div>
      {children ? <div className="space-y-2.5">{children}</div> : null}
    </article>
  );
}
