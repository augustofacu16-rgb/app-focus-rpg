# Especificación Técnica — Bloque 3 (Dominio, Persistencia Operativa, Vistas Funcionales y Esquema BD)

Este documento es la **fuente única de verdad** para los workers del swarm que implementan el Bloque 3 de `app-focus-rpg`.

## 1. Reglas Transversales Obligatorias

1. **Idioma (`DEC-03`):** 100% español en UI, etiquetas accesibles, mensajes de error, nombres de funciones/variables, comentarios, tests y documentación.
2. **Restricciones de TypeScript y Oxlint del repositorio:**
   - `tsconfig.app.json`: `"target": "es2023"`, `"lib": ["ES2023", "DOM"]` → **NO usar** `Object.groupBy` (ES2024) ni `Temporal` global. Sí se permiten `.toSorted()`, `.toReversed()`, `.with()`, `structuredClone`, `URLSearchParams`.
   - `"erasableSyntaxOnly": true` → **NO usar `enum`** de TypeScript (usar uniones literales o `as const`).
   - `"verbatimModuleSyntax": true` → usar siempre `import type { ... }` para importaciones de solo tipos.
   - `"noUnusedLocals": true`, `"noUnusedParameters": true`.
   - `.oxlintrc.json`: `"react/only-export-components": ["warn", { "allowConstantExport": true }]` → en archivos `.tsx` exportar únicamente componentes React (y constantes). Toda función auxiliar va en archivos `.ts`.
3. **Decisiones cerradas de `docs/Auditoria_Dudas_Cliente.md`:**
   - **`OPEN-07` (Confirmado — Primera sesión única del día):** La bienvenida/diálogo inicial con la Guía ocurre una sola vez por fecha calendario local (`AAAA-MM-DD`). En aperturas posteriores del mismo día, `VistaPueblo` no repite la bienvenida intrusiva ni alertas previas (`eventosVistosIds`).
   - **`OPEN-09` (Avance — Doble eje de progresión):** Todos los personajes (`guia`, `aventurera`, `bibliotecaria`) poseen **Vínculo / Nivel afectivo** (`puntosVinculo` acumulado total, `nivelVinculo = Math.floor(puntosVinculo / puntosPorNivelVinculo)`). En expediciones se eligen de `1` a `balance.expedicion.maxAventurerosPorExpedicion` (`3`) participantes (preseleccionando `aventurera`), acreditando `xp` (nivel) y `puntosVinculo` a quienes participan. Completar misiones acredita vínculo con `guia` y XP a los personajes con `rol === 'aventurero'`. Sesiones y cierres de lectura acreditan vínculo con `bibliotecaria`.
   - **`OPEN-11` (Resuelta — Carga manual de libros):** `Libro.portada?: string` (opcional en TS para compatibilidad con `respaldo.test.ts`, pero obligatoria en el formulario de alta manual permitiendo subir imagen local comprimida a DataURL, elegir portada base o ingresar URL). `paginasTotales` (y los demás metadatos) es **siempre editable manualmente**.
   - **`OPEN-03` / `OPEN-19` (Resueltas — Temporizador resiliente y notificaciones):** Nunca decrementar un contador en memoria. Persistir `iniciadaEn` + `duracionPlanificadaMs` (`estado: 'activa'`) y recalcular `Date.now() - iniciadaEn` en intervalo de 1s, en `visibilitychange` / `focus` y al reabrir la app. Notificación Web opcional (`Notification API`) tras permiso explícito del usuario.
4. **Cumplimiento de `modern-web-guidance`:**
   - **Modales nativos (`<dialog>`):** Usar `src/ui/componentes/DialogoModal.tsx` abierto con `showModal()` y cerrado con `close()` / `<form method="dialog">`. **NO** agregar `role="dialog"`, `aria-modal`, trampas manuales de foco ni `overflow: hidden` en `html`/`body`. En confirmaciones destructivas poner `autoFocus` en el botón seguro ("Cancelar"). En `src/ui/tema.css` agregar `dialog:modal { overscroll-behavior: contain; }` y `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; ... }`, sin fijar `display` incondicional sobre `dialog`.
   - **Formularios accesibles:** `<label htmlFor>` visible asociado a cada control; `<fieldset>` + `<legend>` con `<input type="radio">` para opciones exclusivas de 2 a 5 valores (`Prioridad`, `Dificultad`) y `<input type="checkbox">` para multi-selección de participantes; envolver filtros en `<search>`; `type="button"` explícito en botones secundarios; áreas táctiles `>= 44px` y `text-base` (`1rem`) en controles de entrada; mensajes de estado con `role="status"`.
   - **Fechas locales sin deriva UTC:** Nunca usar `new Date('AAAA-MM-DD')` ni `new Date().toISOString().slice(0, 10)` para fechas calendario locales. Usar siempre `src/domain/fechas.ts`.
   - **Query en hash:** Parsear `?misionId=` desde `window.location.hash` extrayendo el segmento posterior a `?` y pasándolo a `new URLSearchParams(...)`.

---

## 2. Propiedad Exclusiva de Archivos por Worker

| Worker | Archivos que puede crear/editar | Prohibido tocar |
| :--- | :--- | :--- |
| `dominio-bd` | `src/domain/tipos.ts`, `src/domain/fechas.ts`, `src/domain/fechas.test.ts`, `src/domain/recompensas.ts`, `src/domain/recompensas.test.ts`, `src/domain/progresion.ts`, `src/domain/progresion.test.ts`, `src/domain/biblioteca.ts`, `src/domain/biblioteca.test.ts`, `src/domain/rachas.ts`, `src/domain/rachas.test.ts`, `src/db/baseDatos.ts`, `src/db/baseDatos.test.ts`, `src/db/respaldo.ts`, `src/db/respaldo.test.ts`, `src/db/operaciones.ts`, `src/db/operaciones.test.ts`, `src/ui/componentes/DialogoModal.tsx`, `src/ui/tema.css` | `src/features/**`, `src/ui/layout/**`, `docs/**`, `README.md` |
| `misiones-pueblo` | `src/features/misiones/**`, `src/features/pueblo/**`, `src/features/personajes/**` | `src/domain/**`, `src/db/**`, `src/ui/**`, otras features, `docs/**` |
| `expediciones` | `src/features/expediciones/**`, `src/ui/layout/MarcoPrincipal.tsx` | `src/domain/**`, `src/db/**`, `src/ui/componentes/**`, `src/ui/tema.css`, otras features, `docs/**` |
| `biblioteca-historial` | `src/features/biblioteca/**`, `src/features/historial/**` | `src/domain/**`, `src/db/**`, `src/ui/**`, otras features, `docs/**` |
| `verificador` | Solo lectura y ejecución de comandos (`npm run typecheck`, `npm test`, `npm run lint`, `npm run build`) | No edita archivos de código; reporta errores al worker dueño |
| `esquema-bd` | `docs/Esquema_BD_Dbdiagram.md`, `agents/Plan_Inicializacion_Proyecto.md`, `README.md` | `src/**` |

---

## 3. Contratos Exactos de la Ola 1 (`dominio-bd`)

### 3.1 `src/domain/tipos.ts`
Mantener intactos todos los campos existentes y agregar:
- En `Expedicion`:
  - `materialesGanados?: number;`
  - `puntosVinculoGanados?: number;`
- En `Libro`:
  - `portada?: string;`
- En `RegistroLectura`:
  - `creadoEn?: number;`
- Nueva interfaz:
  ```ts
  /** Estado diario y de avisos ya mostrados al jugador (OPEN-07). */
  export interface EstadoJugador {
    /** Identificador del registro (p. ej. 'principal'). */
    id: string;
    /** Fecha local AAAA-MM-DD en que se mostró la bienvenida diaria. */
    ultimaBienvenidaFecha?: string;
    /** Identificadores de eventos/notificaciones ya vistos para no repetirlos. */
    eventosVistosIds: string[];
  }
  ```
- En `Respaldo['datos']`:
  - `estadoJugador?: EstadoJugador[];` (opcional para compatibilidad retroactiva con `Respaldo.version = 1`).

### 3.2 `src/domain/fechas.ts`
- `export function obtenerFechaLocalISO(fecha: Date = new Date()): string`
  - Devuelve `AAAA-MM-DD` usando `getFullYear()`, `getMonth() + 1`, `getDate()`.
- `export function sumarDiasFechaISO(fechaISO: string, dias: number): string`
  - Parsea año/mes/día con split/Number, opera con `Date.UTC(a, m - 1, d + dias)` y formatea `AAAA-MM-DD` usando getters UTC.
- `export function diferenciaDiasCalendario(inicioISO: string, finISO: string): number`
  - Devuelve `(utcFin - utcInicio) / 86_400_000` redondeado a entero.
- `export function esFechaISOValida(fechaISO: string): boolean`
  - Valida formato `/^\d{4}-\d{2}-\d{2}$/` y que coincida al reconstruir con `Date.UTC`.

### 3.3 `src/domain/recompensas.ts`
Importar `balance` desde `../content/balance.json`.
- `export interface RecompensaMision { xp: number; monedas: number; puntosVinculoGuia: number; }`
- `export function calcularRecompensaMision(dificultad: Dificultad, prioridad: Prioridad, config = balance): RecompensaMision`
  - `multiplicador = prioridad === 'del_dia' ? config.multiplicadorPrioridadDelDia : 1`
  - `xp = Math.round(config.xpPorDificultad[dificultad] * multiplicador)`
  - `monedas = Math.round(config.monedasPorDificultad[dificultad] * multiplicador)`
  - `puntosVinculoGuia = Math.max(1, Math.round(xp / 5))`
- `export interface ParametrosRecompensaExpedicion { duracionPlanificadaMs: number; duracionRealMs: number; interrumpida: boolean; minutosPreviosHoy?: number; bonificacionRachaPorcentaje?: number; }`
- `export interface RecompensaExpedicion { xpGanada: number; monedasGanadas: number; materialesGanados: number; puntosVinculo: number; minutosAcreditados: number; aplicoTopeDiario: boolean; }`
- `export function calcularRecompensaExpedicion(params: ParametrosRecompensaExpedicion, config = balance): RecompensaExpedicion`
  - `duracionEfectivaMs = interrumpida ? Math.min(Math.max(0, duracionRealMs), duracionPlanificadaMs) : Math.max(0, duracionPlanificadaMs)`
  - `minutosEfectivos = duracionEfectivaMs / 60_000`
  - Si `minutosEfectivos < config.expedicion.minutosMinimosParaRecompensa` → todos en `0`, `aplicoTopeDiario: false`.
  - `cupoPleno = Math.max(0, config.expedicion.topeMinutosDiariosRecompensaPlena - Math.max(0, minutosPreviosHoy ?? 0))`
  - `minutosPlenos = Math.min(minutosEfectivos, cupoPleno)`
  - `minutosConDescuento = Math.max(0, minutosEfectivos - minutosPlenos)`
  - `minutosPonderados = minutosPlenos + minutosConDescuento * config.expedicion.factorRendimientoDecreciente`
  - `bonoRacha = Math.min(Math.max(0, bonificacionRachaPorcentaje ?? 0), config.racha.bonificacionMaximaPorcentaje)`
  - `multiplicadorRacha = 1 + bonoRacha / 100`
  - `xpGanada = Math.max(1, Math.round(minutosPonderados * config.expedicion.xpPorMinuto * multiplicadorRacha))`
  - `monedasGanadas = Math.max(1, Math.round(minutosPonderados * config.expedicion.monedasPorMinuto * multiplicadorRacha))`
  - `materialesGanados = !interrumpida ? Math.max(1, Math.floor(minutosPlenos / 15)) : Math.floor(minutosPlenos / 25)`
  - `puntosVinculo = Math.max(1, Math.round(minutosPonderados / 5))`
  - `minutosAcreditados = Math.floor(minutosEfectivos)`
  - `aplicoTopeDiario = minutosConDescuento > 0`

### 3.4 `src/domain/progresion.ts`
- `export function calcularXpRequeridaNivel(nivel: number, config = balance.progresion): number`
  - `Math.round(config.xpBaseNivel * Math.pow(config.factorCrecimientoNivel, Math.max(0, nivel - 1)))`
- `export interface ResultadoExperiencia { nivel: number; xp: number; nivelesSubidos: number; xpSiguienteNivel: number; }`
- `export function aplicarExperiencia(actual: Pick<Personaje, 'nivel' | 'xp'>, xpGanada: number, config = balance.progresion): ResultadoExperiencia`
  - Suma `Math.max(0, Math.round(xpGanada))` a `xp`, sube de nivel en bucle mientras `xp >= calcularXpRequeridaNivel(nivel, config)`.
- `export interface ProgresoVinculo { nivelVinculo: number; puntosEnNivelActual: number; puntosPorNivel: number; }`
- `export function obtenerProgresoVinculo(puntosVinculo: number, config = balance.progresion): ProgresoVinculo`
  - `puntosSeguros = Math.max(0, Math.floor(puntosVinculo))`
  - `nivelVinculo = Math.floor(puntosSeguros / config.puntosPorNivelVinculo)`
  - `puntosEnNivelActual = puntosSeguros % config.puntosPorNivelVinculo`
- `export interface ResultadoVinculo extends ProgresoVinculo { puntosVinculo: number; nivelesVinculoSubidos: number; }`
- `export function aplicarVinculo(actual: Pick<Personaje, 'puntosVinculo' | 'nivelVinculo'>, puntosGanados: number, config = balance.progresion): ResultadoVinculo`
  - Acumula `puntosSeguros = Math.max(0, Math.floor(actual.puntosVinculo)) + Math.max(0, Math.round(puntosGanados))`.
  - Calcula nuevo `nivelVinculo` y `nivelesVinculoSubidos = Math.max(0, nivelVinculo - actual.nivelVinculo)`.

### 3.5 `src/domain/biblioteca.ts`
- `export interface EstadoRestauracionBiblioteca { estadoVisual: EstadoVisualEdificio; minutosEfectivos: number; siguienteEstado: EstadoVisualEdificio | null; minutosObjetivoSiguiente: number | null; librosObjetivoSiguiente: number | null; porcentajeProgreso: number; }`
- `export function calcularEstadoBiblioteca(minutosLectura: number, librosCompletados: number, config = balance.biblioteca): EstadoRestauracionBiblioteca`
  - `minutosSeguros = Math.max(0, minutosLectura)`, `librosSeguros = Math.max(0, librosCompletados)`.
  - `minutosEfectivos = minutosSeguros + librosSeguros * config.bonificacionLibroCompletado.minutosEquivalentes`.
  - Si `minutosEfectivos >= config.umbrales.recuperada.minutos || librosSeguros >= config.umbrales.recuperada.libros` → `'recuperada'`, `siguienteEstado: null`, `porcentajeProgreso: 100`.
  - Si `minutosEfectivos >= config.umbrales.parcial.minutos || librosSeguros >= config.umbrales.parcial.libros` → `'parcial'`, `siguienteEstado: 'recuperada'`, progreso relativo entre parcial y recuperada (por minutos o libros, el mayor, acotado `[0, 100]`).
  - Caso contrario → `'danada'`, `siguienteEstado: 'parcial'`, progreso relativo hacia parcial (por minutos o libros, el mayor, acotado `[0, 100]`).

### 3.6 `src/domain/rachas.ts`
- `export interface ResumenRachaFlexible { rachaActual: number; mejorRacha: number; diasActivosTotales: number; enDescansoHoy: boolean; bonificacionPorcentaje: number; }`
- `export function calcularRachaFlexible(fechasActivasISO: Iterable<string>, fechaReferenciaISO: string, config = balance.racha): ResumenRachaFlexible`
  - Filtra fechas válidas `<= fechaReferenciaISO`, deduplica en `Set<string>`, ordena ascendente con `.toSorted()`.
  - `diasActivosTotales = conjunto.size`.
  - `enDescansoHoy = !conjunto.has(fechaReferenciaISO)`.
  - Regla de racha flexible (sin castigo al descanso, `RN-02`):
    - En cualquier ventana móvil de 7 días `[d, d + 6]` (acotada hasta `fechaReferenciaISO`), se permiten hasta `config.diasDescansoPermitidosPorSemana` días sin actividad.
    - Para `rachaActual`: si no hay actividad hoy ni en los últimos `diasDescansoPermitidosPorSemana` días previos, `rachaActual = 0`. En caso contrario, caminar hacia atrás desde el último día activo `<= fechaReferenciaISO` permitiendo huecos de descanso mientras la cantidad de días sin actividad dentro de cada ventana de 7 días dentro de la racha no supere `diasDescansoPermitidosPorSemana`. `rachaActual` cuenta la cantidad de **días activos** dentro de esa racha flexible (o días sostenidos; importante documentarlo y testearlo consistentemente: contar días activos evita inflar la racha con días de descanso).
    - `mejorRacha`: máximo valor alcanzado evaluando la misma regla sobre el historial ordenado.
    - `bonificacionPorcentaje = Math.min(config.bonificacionMaximaPorcentaje, rachaActual)`.

### 3.7 `src/db/baseDatos.ts` y `src/db/respaldo.ts`
- En `BaseDatosFocus`:
  - Mantener `this.version(1).stores({ ... })` **sin cambios**.
  - Agregar propiedad `estadoJugador!: EntityTable<EstadoJugador, 'id'>;`.
  - Agregar `this.version(2).stores({ estadoJugador: 'id' });`.
- En `inicializarBaseDatos`: incluir `base.estadoJugador` en la transacción y crear `{ id: 'principal', eventosVistosIds: [] }` si no existe.
- En `respaldo.ts`:
  - Exportar `estadoJugador` en `respaldo.datos.estadoJugador`.
  - En `validarRespaldo`: validar que `estadoJugador`, si está presente (`!== undefined`), sea un array (retrocompatible con respaldos v1 sin ese campo).
  - En `importarRespaldo`: limpiar y restaurar `base.estadoJugador` con `respaldo.datos.estadoJugador ?? []`.
  - Agregar `export async function leerArchivoRespaldo(archivo: File): Promise<Respaldo>` (usa `await archivo.text()`, `JSON.parse`, `validarRespaldo`, y devuelve el `Respaldo` tipado con errores claros en español).

### 3.8 `src/db/operaciones.ts`
Todas las mutaciones sobre IndexedDB que afectan progreso, recompensas, vínculos o estado de la biblioteca viven aquí, ejecutándose dentro de `base.transaction('rw', ...)` para atomicidad e idempotencia:
- **Helper interno de fecha:** `obtenerFechaLocalISO` desde `../domain/fechas`.
- **Helper interno de racha actual:** calcula fechas activas a partir de misiones completadas, expediciones (`completada` o `interrumpida` con `xpGanada > 0`), y `registrosLectura`.
- **Misiones:**
  - `crearMision(datos: { titulo: string; prioridad: Prioridad; dificultad: Dificultad; fecha?: string }, base = db): Promise<number>`
  - `editarMision(id: number, cambios: Partial<Pick<Mision, 'titulo' | 'prioridad' | 'dificultad' | 'fecha'>>, base = db): Promise<void>`
  - `posponerMisionParaManana(id: number, fechaReferenciaISO = obtenerFechaLocalISO(), base = db): Promise<void>` (mueve `fecha` a mañana y `estado: 'pospuesta'`, sin penalización)
  - `reactivarMisionHoy(id: number, fechaHoyISO = obtenerFechaLocalISO(), base = db): Promise<void>` (mueve `fecha` a hoy y `estado: 'pendiente'`)
  - `eliminarMision(id: number, base = db): Promise<void>`
  - `completarMisionSinTemporizador(id: number, base = db): Promise<ResultadoCompletarMision>` (si ya estaba completada, devuelve `yaCompletada: true` sin doble acreditación; si no, marca completada, suma `monedas`, suma `puntosVinculoGuia` a `'guia'`, suma `xp` a personajes con `rol === 'aventurero'`, y devuelve el detalle con subidas de nivel/vínculo).
- **Expediciones:**
  - `iniciarExpedicion(datos: { actividad: string; misionId?: number; personajesIds: string[]; duracionPlanificadaMin: number; ahoraMs?: number }, base = db): Promise<number>` (valida que no exista ya otra expedición `'activa'`, que haya entre `1` y `balance.expedicion.maxAventurerosPorExpedicion` personajes y duración `>= 1` min).
  - `finalizarExpedicion(id: number, opciones: { interrumpida: boolean; ahoraMs?: number; fechaHoyISO?: string }, base = db): Promise<ResultadoFinalizarExpedicion>` (idempotente: si ya no está `'activa'`, devuelve `yaFinalizada: true` con los datos ya guardados sin volver a acreditar; calcula `minutosPreviosHoy` de otras expediciones cerradas en la fecha local hoy, aplica `calcularRachaFlexible` y `calcularRecompensaExpedicion`, actualiza `expediciones`, `recursos`, y `personajes` participantes con `aplicarExperiencia` y `aplicarVinculo`, y devuelve el resumen completo incluyendo `subidasNivel`, `subidasVinculo` y `aplicoTopeDiario`).
- **Biblioteca:**
  - Helper interno `recalcularYGuardarBiblioteca(base, deltaVinculoBibliotecaria?)`: calcula `minutosLectura` sumando `registrosLectura.minutos` y `librosCompletados` contando `libros` con `estado === 'completado'`, aplica `calcularEstadoBiblioteca`, actualiza `edificios('biblioteca')`, y opcionalmente aplica vínculo a `'bibliotecaria'`.
  - `crearLibro(datos: { titulo: string; autor?: string; paginasTotales?: number; capituloActual?: string; portada?: string }, base = db): Promise<number>`
  - `editarLibro(id: number, cambios: Partial<Pick<Libro, 'titulo' | 'autor' | 'paginasTotales' | 'paginaActual' | 'capituloActual' | 'portada' | 'notaFinal'>>, base = db): Promise<void>`
  - `eliminarLibro(id: number, base = db): Promise<void>` (borra libro y sus `registrosLectura`, recalcula estado de biblioteca sin penalizar otras lecturas)
  - `registrarSesionLectura(datos: { libroId: number; minutos: number; paginasLeidas: number; capitulo?: string; reflexion?: string; fecha?: string }, base = db): Promise<{ registroId: number; estadoBiblioteca: EstadoVisualEdificio; cambioEstado: boolean; puntosVinculoGanados: number }>` (actualiza `paginaActual` del libro sin exceder `paginasTotales` si existe, suma `Math.max(1, Math.round(minutos / 5))` de vínculo con `bibliotecaria` y recalcula biblioteca).
  - `editarSesionLectura(registroId: number, cambios: Partial<Pick<RegistroLectura, 'fecha' | 'minutos' | 'paginasLeidas' | 'capitulo' | 'reflexion'>>, base = db): Promise<void>` (recalcula diferencia de páginas en el libro si corresponde y recalcula biblioteca).
  - `eliminarSesionLectura(registroId: number, base = db): Promise<void>` (elimina sesión y recalcula biblioteca).
  - `completarLibro(libroId: number, notaFinal?: string, base = db): Promise<{ yaCompletado: boolean; estadoBiblioteca: EstadoVisualEdificio; cambioEstado: boolean; bonificacionVinculo: number }>` (idempotente: marca `estado: 'completado'`, `completadoEn: Date.now()`, `notaFinal`, otorga `balance.biblioteca.bonificacionLibroCompletado.puntosVinculoBibliotecaria` a `'bibliotecaria'` y recalcula biblioteca).
- **Estado diario (`OPEN-07`):**
  - `registrarBienvenidaDiaria(fechaISO = obtenerFechaLocalISO(), base = db): Promise<void>`
  - `marcarEventosVistos(ids: string[], base = db): Promise<void>`

### 3.9 `src/ui/componentes/DialogoModal.tsx` y `src/ui/tema.css`
- `DialogoModal`:
  - Props: `abierto: boolean`, `titulo: string`, `descripcion?: string`, `onCerrar: () => void`, `children: ReactNode`, `className?: string`.
  - Renderiza `<dialog ref={ref} aria-labelledby={idTitulo} onClose={handleClose}>` sin `role="dialog"` ni `aria-modal`.
  - Sincroniza `abierto` mediante `useEffect` llamando `showModal()` cuando pasa a `true` (y `!dialog.open`) y `close()` cuando pasa a `false` (y `dialog.open`).
  - Lee/limpia `dialog.returnValue = ''` en `close`.
  - Incluye botón de cierre visible con nombre accesible (`Cerrar diálogo`) y `type="button"`.
- En `src/ui/tema.css`, agregar fuera de `@layer` o en `@layer base`:
  ```css
  dialog:modal {
    overscroll-behavior: contain;
  }

  dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background-color: rgb(15 23 42 / 0.55);
  }
  ```

---

## 4. Verificación Final del Bloque 3

1. `npm run typecheck` → exit 0.
2. `npm test` → 100% de tests pasando (`baseDatos`, `respaldo`, `operaciones`, `fechas`, `recompensas`, `progresion`, `biblioteca`, `rachas`, `navegacion`).
3. `npm run lint` → 0 errores y 0 advertencias.
4. `npm run build` → exit 0.
5. `docs/Esquema_BD_Dbdiagram.md` con el inventario completo de entidades/enums/recursos, **Prompt listo para pegar en `dbdiagram.io`** y **DBML canónico completo**, consistente con `src/domain/tipos.ts` y `src/db/baseDatos.ts`.
