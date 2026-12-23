# Especificación Técnica — Bloque 4 (UI Estructural Independiente del Arte)

Este documento es la **fuente única de verdad** para los workers del swarm que implementan el **Bloque 4** de `app-focus-rpg`, cerrando los 4 bloques del plan inicial del MVP.

## 1. Reglas Transversales Obligatorias

1. **Idioma (`DEC-03`):** 100% español en UI, etiquetas accesibles, mensajes, nombres de funciones/variables, comentarios, tests y documentación.
2. **Restricciones de TypeScript y Oxlint:**
   - `tsconfig.app.json`: `"target": "es2023"`, `"lib": ["ES2023", "DOM"]` → sin `Object.groupBy`, sin `Temporal` global. Sí `.toSorted()`, `.toReversed()`, `.with()`, `structuredClone`, `URLSearchParams`.
   - `"erasableSyntaxOnly": true` → sin `enum` nativo de TS.
   - `"verbatimModuleSyntax": true` → siempre `import type { ... }` para tipos.
   - `"noUnusedLocals": true`, `"noUnusedParameters": true`.
   - `.oxlintrc.json`: `"react/only-export-components": ["warn", { "allowConstantExport": true }]` → **ningún archivo `.tsx` exporta hooks, funciones puras ni contextos**. Toda lógica auxiliar, contexto y hooks van en archivos `.ts` hermanos (`sistemaAvisos.ts`, `anilloTemporizador.ts`, `resolucionAssets.ts`).
3. **No tocar núcleo de datos ni dominio:** Ningún worker del Bloque 4 modifica `src/domain/**` ni `src/db/**`.
4. **Cumplimiento de `modern-web-guidance` (`persistent-toast-notifications`, `motion`, `dialog`, `forms`):**
   - **Avisos flotantes (`AvisoFlotante.tsx`):**
     - Región persistente `<section aria-label="Notificaciones de progreso">` posicionada para no tapar la barra inferior móvil (`bottom-[calc(var(--barra-movil-alto)+env(safe-area-inset-bottom,0px)+0.75rem)] md:bottom-6`).
     - Región viva pre-montada `<div role="status" aria-live="polite" aria-atomic="true" className="sr-only">` que anuncia solo el texto visible del aviso.
     - Temporizador de autocierre que **se pausa automáticamente** cuando el foco de teclado o el puntero están dentro del aviso (`onFocusCapture`/`onBlurCapture`, `onPointerEnter`/`onPointerLeave`).
     - Botón accesible `"Cerrar aviso"` (`type="button"`, `min-h-11 min-w-11`).
     - **Nunca** renderizar ni disparar un aviso dentro de un `<dialog>` abierto: cerrar primero el modal y luego emitir el aviso.
     - La información crítica siempre debe permanecer identificable en la UI persistente (tablero, recursos, historial) aunque el aviso se cierre.
   - **Animaciones (`motion`):**
     - Preferir `opacity` y `transform` (compositor).
     - En `src/ui/tema.css`, envolver animaciones de entrada/salida de `<dialog>` con `@media (prefers-reduced-motion: no-preference)`, `@starting-style` y `transition-behavior: allow-discrete` declarado **como propiedad separada después de `transition`**.
     - En componentes con `motion/react`, respetar siempre `useReducedMotion()` (duración `0` o estado estático cuando reduce movimiento).
     - No usar `animation-duration: 0.01ms` global ni flasheos.
   - **Contraste claro/oscuro:** usar únicamente tokens semánticos de `src/ui/tema.css` (`bg-acento text-acento-texto`, `bg-restauracion text-acento-texto`, `bg-vinculo text-acento-texto`, `bg-superficie`, `bg-superficie-alt`, `text-texto`, `text-texto-secundario`, `border-borde`). Nunca usar `text-white` sobre fondos que se vuelven claros en modo oscuro.

---

## 2. Propiedad Exclusiva de Archivos por Worker

| Worker | Archivos que puede crear/editar | Prohibido tocar |
| :--- | :--- | :--- |
| `dominio-bd` | `src/ui/tema.css`, `src/ui/componentes/IndicadorRecurso.tsx`, `src/ui/componentes/anilloTemporizador.ts`, `src/ui/componentes/anilloTemporizador.test.ts`, `src/ui/componentes/AnilloTemporizador.tsx`, `src/ui/componentes/TarjetaMision.tsx`, `src/ui/componentes/sistemaAvisos.ts`, `src/ui/componentes/sistemaAvisos.test.ts`, `src/ui/componentes/AvisoFlotante.tsx`, `src/ui/contenedores/resolucionAssets.ts`, `src/ui/contenedores/resolucionAssets.test.ts`, `src/ui/contenedores/ContenedorEscena.tsx`, `src/ui/contenedores/ContenedorPersonaje.tsx`, `src/ui/contenedores/CajaDialogo.tsx`, `src/App.tsx` | `src/domain/**`, `src/db/**`, `src/features/**`, `src/ui/layout/**`, `docs/**`, `README.md` |
| `misiones-pueblo` | `src/features/misiones/**`, `src/features/pueblo/**`, `src/features/personajes/**` | `src/domain/**`, `src/db/**`, `src/ui/**`, otras features, `docs/**` |
| `expediciones` | `src/features/expediciones/**`, `src/ui/layout/MarcoPrincipal.tsx` | `src/domain/**`, `src/db/**`, `src/ui/componentes/**`, `src/ui/contenedores/**`, `src/ui/tema.css`, otras features, `docs/**` |
| `biblioteca-historial` | `src/features/biblioteca/**`, `src/features/historial/**` | `src/domain/**`, `src/db/**`, `src/ui/**`, otras features, `docs/**` |
| `esquema-bd` | `agents/Plan_Inicializacion_Proyecto.md`, `README.md` | `src/**`, `docs/**` |
| `verificador` | Solo lectura y ejecución (`npm run typecheck && npm test && npm run lint && npm run build`) | No edita archivos |

---

## 3. Contratos Exactos de la Ola 1 (`dominio-bd`)

### 3.1 `src/ui/tema.css`
Mantener los tokens existentes y completar tokens neutros para re-tematización anime desde un único archivo:
- `--fondo-aviso`, `--borde-aviso`, `--sombra-suave`, `--sombra-elevada`, `--radio-tarjeta`, `--radio-control`, `--acento-racha` (claro y oscuro), `--barra-restauracion`, `--barra-xp`, `--barra-vinculo`.
- Registrar los nuevos colores en `@theme inline` (ej. `--color-racha: var(--acento-racha)`).
- Animación discreta de entrada/salida para `dialog:modal` y `dialog::backdrop` dentro de `@media (prefers-reduced-motion: no-preference)`, usando `transition` + `transition-behavior: allow-discrete` en declaración separada y `@starting-style`, **sin** fijar `display` incondicional sobre `dialog`.

### 3.2 `src/ui/componentes/IndicadorRecurso.tsx`
```ts
export type TipoRecurso =
  | 'monedas'
  | 'materiales'
  | 'xp'
  | 'vinculo'
  | 'restauracion'
  | 'racha';

export interface PropiedadesIndicadorRecurso {
  tipo: TipoRecurso;
  etiqueta: string;
  valor: number | string;
  subtexto?: string;
  prefijo?: string; // ej. '+'
  sufijo?: string;  // ej. '%'
  compacto?: boolean;
  className?: string;
}
```
- Iconos Lucide por tipo (`Coins`, `Package`, `Sparkles`, `Heart`, `BookOpen`, `Flame`).
- Números siempre con `tabular-nums`.
- Micro-realce (`motion.span` con escala sutil y/o opacidad al incrementarse `valor` numérico) respetando `useReducedMotion()`.
- Modo `compacto`: chip horizontal liviano para barra lateral/cabecera móvil y vistas previas de recompensa. Modo normal: tarjeta clara con icono en contenedor de superficie alternativa, etiqueta, valor prominente y `subtexto` opcional.

### 3.3 `src/ui/componentes/anilloTemporizador.ts` (+ `.test.ts`) y `AnilloTemporizador.tsx`
En `anilloTemporizador.ts` (puro, testeable en Node):
```ts
export interface GeometriaAnillo {
  radio: number;
  circunferencia: number;
  progresoNormalizado: number; // [0, 1]
  desplazamientoTrazo: number; // circunferencia * (1 - progresoNormalizado)
}

export function calcularGeometriaAnillo(
  valor: number,
  maximo: number,
  tamanoPx: number,
  grosorPx: number,
): GeometriaAnillo;
```
En `AnilloTemporizador.tsx`:
```ts
export interface PropiedadesAnilloTemporizador {
  valor: number; // transcurridoMs
  maximo: number; // duracionPlanificadaMs
  textoPrincipal: string; // ej. '24:30'
  etiquetaEstado: string; // ej. 'Tiempo restante'
  subtexto?: string;
  etiquetaAccesible: string;
  finalizada?: boolean;
  tamano?: number; // defecto 220
  grosor?: number; // defecto 14
  className?: string;
}
```
- SVG circular responsivo con pista (`stroke="var(--barra-pista)"`) y `motion.circle` animado (`stroke={finalizada ? 'var(--barra-restauracion)' : 'var(--barra-xp)'}`) con `strokeDasharray` / `strokeDashoffset` respetando `useReducedMotion()`.
- Centro con `etiquetaEstado`, `textoPrincipal` en `tabular-nums` (`aria-live="off"` para no saturar lectores cada segundo) y `subtexto` opcional.
- Elemento `<progress className="sr-only">` asociado a `<label htmlFor={id}>` para accesibilidad semántica.

### 3.4 `src/ui/componentes/TarjetaMision.tsx`
```ts
export interface PropiedadesTarjetaMision {
  mision: Mision;
  hoyISO: string;
  recompensa: {
    xp: number;
    monedas: number;
    puntosVinculoGuia: number;
  };
  onCompletar: (mision: Mision) => void;
  onEditar: (mision: Mision) => void;
  onPosponer: (mision: Mision) => void;
  onReactivar: (mision: Mision) => void;
  onEliminar: (mision: Mision) => void;
}
```
- Componente `<li>` o `<article>` (usar `<article>` para reutilizar dentro de `<li>` en `VistaMisiones`).
- Realce visual sutil para `prioridad === 'del_dia'` (borde izquierdo `border-s-4 border-s-acento`).
- Insignias de prioridad, dificultad y estado; fecha legible (`Hoy (AAAA-MM-DD)` / `Mañana (AAAA-MM-DD)`).
- Recompensa estimada presentada con `<IndicadorRecurso compacto />` (`xp`, `monedas`, `vinculo`).
- Botones de acción rápida (`min-h-11`, `type="button"`): `Completar` (si no completada), `<a href="#/expedicion?misionId=<id>">Iniciar expedición</a>` (si pendiente con `id`), `Editar`, `Posponer para mañana` (si pendiente), `Traer a hoy` (si pospuesta), `Eliminar`.

### 3.5 `src/ui/componentes/sistemaAvisos.ts` (+ `.test.ts`) y `AvisoFlotante.tsx`
En `sistemaAvisos.ts`:
```ts
export type TonoAviso = 'info' | 'exito' | 'xp' | 'vinculo' | 'restauracion' | 'alerta';

export interface AvisoFlotanteItem {
  id: string;
  titulo: string;
  detalle?: string;
  tono: TonoAviso;
  duracionMs: number; // 0 = persistente hasta cerrar manualmente
}

export interface NuevoAviso {
  titulo: string;
  detalle?: string;
  tono?: TonoAviso;
  duracionMs?: number; // defecto 5500
}

export interface ValorContextoAvisos {
  avisos: readonly AvisoFlotanteItem[];
  mostrarAviso: (aviso: NuevoAviso) => string;
  cerrarAviso: (id: string) => void;
  limpiarAvisos: () => void;
}

export const MAX_AVISOS_VISIBLES = 4;
export function reducirAvisos(
  estado: readonly AvisoFlotanteItem[],
  accion:
    | { tipo: 'agregar'; aviso: AvisoFlotanteItem }
    | { tipo: 'cerrar'; id: string }
    | { tipo: 'limpiar' },
): AvisoFlotanteItem[];

export const ContextoAvisos = createContext<ValorContextoAvisos | null>(null);
export function useAvisos(): ValorContextoAvisos; // lanza error en español si falta ProveedorAvisos
```
En `AvisoFlotante.tsx` (exporta únicamente `ProveedorAvisos` y `AvisoFlotante`):
- `ProveedorAvisos` mantiene la pila (máx 4 avisos visibles), el contador incremental de IDs y renderiza `{children}` + la región flotante `<section aria-label="Notificaciones de progreso">` con `<div role="status" aria-live="polite" aria-atomic="true" className="sr-only">` que anuncia solo el texto visible del último aviso.
- Cada `AvisoFlotante`:
  - `data-tono`, icono acorde al tono (`Info`, `CheckCircle2`, `Sparkles`, `Heart`, `BookOpen`, `AlertCircle`), título y `detalle` opcional.
  - Entrada/salida animada con `AnimatePresence` + `motion.div` (`opacity` y `y` respetando `useReducedMotion()`).
  - Autocierre pausado cuando el puntero (`onPointerEnter`/`onPointerLeave`) o el foco (`onFocusCapture`/`onBlurCapture`) está dentro del aviso.
  - Botón `"Cerrar aviso"` (`type="button"`, `min-h-11 min-w-11`, `aria-label="Cerrar aviso"`).
  - Posicionado sobre la barra inferior en móvil (`bottom-[calc(var(--barra-movil-alto)+env(safe-area-inset-bottom,0px)+0.75rem)] md:bottom-6`) y sin robar foco al aparecer.

### 3.6 `src/ui/contenedores/resolucionAssets.ts` (+ `.test.ts`)
Funciones puras para desacoplar completamente el arte futuro del cliente:
```ts
export function resolverRutaFondo(fondo?: string): string | null;
export function resolverCandidatosSprite(sprite?: string, expresion?: string): string[];
// Ej: ('guia.webp', 'feliz') -> ['/assets/personajes/guia_feliz.webp', '/assets/personajes/guia.webp']
// Ej: ('guia.webp', 'neutral') -> ['/assets/personajes/guia_neutral.webp', '/assets/personajes/guia.webp']
// Ej: ('guia.webp', undefined) -> ['/assets/personajes/guia.webp']
export function formatearEstadoConEtapa(estadoTexto: string, etapa?: string): string;
// Ej: ('Estado: Parcialmente restaurada', '2/3') -> 'Estado: Parcialmente restaurada (2/3)'
```

### 3.7 `src/ui/contenedores/ContenedorEscena.tsx`
```ts
export interface ZonaInteractivaEscena {
  id: string;
  etiqueta: string;
  destinoHref: string;
  /** Porcentaje horizontal [0..100] sobre el lienzo 16:9. */
  xPorcentaje: number;
  /** Porcentaje vertical [0..100] sobre el lienzo 16:9. */
  yPorcentaje: number;
  detalle?: string;
}

export interface PropiedadesContenedorEscena {
  titulo: string;
  estadoTexto: string;
  /** Nombre de archivo o ruta dentro de `/assets/fondos/`. */
  fondo?: string;
  /** Indicador opcional de etapa (ej. '1/3', '2/3', '3/3'). */
  etapa?: string;
  /** Puntos clicables (hotspots) superpuestos sobre la escena 16:9. */
  zonasInteractivas?: readonly ZonaInteractivaEscena[];
}
```
- Mantiene proporción `aspect-video` (16:9), muestra la imagen si existe o el bloque técnico limpio con `formatearEstadoConEtapa(estadoTexto, etapa)`.
- Transición suave de `opacity` con `motion.div` al cambiar `estadoTexto` / `fondo` (respetando `useReducedMotion()`).
- Si recibe `zonasInteractivas`, en `sm+` las posiciona con `left`/`top` porcentuales (`-translate-x-1/2 -translate-y-1/2`, `min-h-11`, alta legibilidad con fondo sólido/borde y foco visible) y en pantallas muy angostas (`< sm`) las ofrece además en una fila ordenada debajo del lienzo para evitar solapamientos táctiles.

### 3.8 `src/ui/contenedores/ContenedorPersonaje.tsx`
Agregar prop opcional `expresion?: string` (ej. `'neutral'`, `'feliz'`, `'concentrada'`, `'orgullosa'`).
- Usa `resolverCandidatosSprite(sprite, expresion)` y avanza al siguiente candidato en `onError`; cuando se agotan, muestra las iniciales limpias.
- Muestra una discreta etiqueta de expresión (si se especifica y no hay sprite cargado o como dato técnico opcional vía prop `mostrarEtiquetaExpresion?: boolean`).

### 3.9 `src/ui/contenedores/CajaDialogo.tsx`
Retrocompatible con `{ hablante, texto, abiertoPorDefecto? }` y ampliado con:
```ts
export interface LineaDialogo {
  hablante: string;
  texto: string;
  rol?: string;
  expresion?: string;
}

export interface PropiedadesCajaDialogo {
  hablante?: string;
  texto?: string;
  lineas?: readonly LineaDialogo[];
  abiertoPorDefecto?: boolean;
  tituloResumen?: string;
  onFinalizar?: () => void;
}
```
- Si se pasa `lineas` (con `length >= 1`), muestra el flujo secuencial estilo novela visual con retrato de iniciales del hablante actual, contador `1 / N` (`tabular-nums`), y botones `Anterior`, `Siguiente` / `Finalizar` y `Saltar` (`type="button"`, `min-h-11`, cumpliendo `RNF-02`).
- Si solo se pasan `hablante` y `texto`, conserva la caja `<details>`/`<summary>` plegable existente.

### 3.10 `src/App.tsx`
Envolver `<MarcoPrincipal>` dentro de `<ProveedorAvisos>` importado desde `./ui/componentes/AvisoFlotante`.
