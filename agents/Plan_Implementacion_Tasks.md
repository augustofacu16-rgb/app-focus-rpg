# Plan de Implementación de TASKS — Desglose Técnico por Subtareas

*Última actualización: 2026-12-24*
*Documento pareado 1:1 con:* [agents/TASKS.md](./TASKS.md)
*Marco de referencia de decisiones y dudas:* [docs/Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md) · [docs/Analisis_Proyecto_Focus_RPG.md](../docs/Analisis_Proyecto_Focus_RPG.md) · [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md)

> [!IMPORTANT]
> **Documento de planificación pura (no ejecutado todavía):** Este archivo especifica paso a paso cómo implementar cada tarea (`T-01`..`T-30`) de [TASKS.md](./TASKS.md). Las tareas del **Bloque 1 (`T-01`..`T-17`, `T-27`..`T-30`)** son independientes de la aceptación del cliente y están listas para ejecutarse en iteraciones posteriores; las del **Bloque 2 (`T-18`..`T-22`)** quedan sujetas al cierre de las dudas abiertas en [docs/Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md); y las del **Bloque 3 (`T-23`..`T-26`)** corresponden a fases post-MVP.

---

## Guía de Ejecución y Restricciones Transversales

Toda implementación derivada de este plan debe respetar las decisiones confirmadas del repositorio:

- **Stack (`DEC-01` / `DEC-02`):** React 19 + Vite 8 + TypeScript (`erasableSyntaxOnly: true`, sin `enum` nativos) + Tailwind CSS v4 + Framer Motion (`motion/react`, respetando siempre `useReducedMotion()`) + IndexedDB (`Dexie.js` v4).
- **Idioma (`DEC-03`):** 100% español en interfaz, mensajes de validación, accesibilidad (`aria-label`, `role="status"`), comentarios y pruebas.
- **Separación motor vs. arte (`DEC-05`):** no acoplar la lógica a guiones ni arte definitivo; leer siempre metadatos desde `src/content/*.json` y assets desde `public/assets/`.
- **Persistencia local y atómica (`DEC-06`, `RNF-01`):** toda operación de cierre o mutación compuesta se implementa en `src/db/operaciones.ts` mediante transacciones `rw` atómicas e idempotentes y se refleja en `src/db/respaldo.ts` y [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md) si cambia el esquema Dexie.
- **Comandos de verificación obligatorios tras cada entrega de código:** `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.
- **Control de versiones (sin `git commit` ni `git push` automáticos):** al terminar una funcionalidad o subtarea **no está permitido ejecutar `git commit` ni `git push`**. Los cambios deben quedar verificados en el árbol de trabajo local para revisión manual del usuario; no se realiza ningún commit ni push sin su solicitud explícita.

---

## Bloque 1 — Tareas Independientes del Cliente (`T-01`..`T-17`, `T-27`..`T-30`)

> Prioridad inicial: estas 21 tareas no dependen de aprobación externa del cliente; resuelven requerimientos ya definidos para la aplicación (incluyendo el esqueleto + demo de cinemáticas `T-27` para validar con el cliente), brechas funcionales verificadas en el código v0.3 y mejoras objetivas del stack técnico y UX/UI.

---

### `T-01` — Biblioteca inmersiva a pantalla completa con hotspots y modales de libros

- **Referencia:** [TASKS.md — T-01](./TASKS.md#31-rediseños-funcionales-y-ux-prioritarios-solicitados--planificados-no-ejecutados-aún) · `RF-04.2`, `RF-04.3`, `RN-06`, `OPEN-11`
- **Estado de diseño:** `[Propuesta vigente — sujeta a cambios]` *(confirmada como diseño base para planificar; no implementada aún)*
- **Objetivo:** Reemplazar el layout tradicional de `VistaBiblioteca` por una escena inmersiva a pantalla completa igual que `VistaPueblo`, donde el fondo dinámico de toda la pestaña es la biblioteca (`biblioteca_danada.webp` / `biblioteca_parcial.webp` / `biblioteca_restaurada.webp`), con un botón **«Añadir libro»** en un estante que abre el modal de alta y un botón **«Libros»** en otro apartado que abre el catálogo de libros cargados permitiendo hacer clic sobre cualquier libro para actualizar su progreso.

#### Subtareas

- [x] **`T-01.1` — Generalizar el modo de vista inmersiva en layout y CSS**
  - **Archivos:** `src/ui/layout/MarcoPrincipal.tsx`, `src/ui/layout/navegacion.ts`, `src/ui/tema.css`, `src/features/pueblo/VistaPueblo.tsx`
  - **Detalle:**
    - Crear helper `esVistaInmersiva(vista: VistaActiva): boolean` en `src/ui/layout/navegacion.ts` que devuelva `true` para `'pueblo'` y `'biblioteca'` (con pruebas en `navegacion.test.ts`).
    - Reemplazar las comprobaciones `vistaActual === 'pueblo'` / `vistaActual !== 'pueblo'` en `MarcoPrincipal.tsx` (líneas 151 y 201) por `esVistaInmersiva(vistaActual)` para que `Biblioteca` ocupe `h-[calc(100dvh-var(--barra-movil-alto)-env(safe-area-inset-bottom,0px))] md:h-dvh` sin padding ni `max-w-5xl`.
    - Generalizar en `src/ui/tema.css` las utilidades `.pueblo-scroller` / `.pueblo-lienzo` (manteniendo alias o renombrando a `.escena-panoramica-scroller` y `.escena-panoramica-lienzo`) para compartir el comportamiento panorámico 16:9 con scroll horizontal centrado en móvil y encuadre completo en escritorio entre Pueblo y Biblioteca.

- [x] **`T-01.2` — Construir el lienzo panorámico dinámico de la Biblioteca**
  - **Archivos:** `src/features/biblioteca/VistaBiblioteca.tsx`, `src/features/biblioteca/portadas.ts`
  - **Detalle:**
    - Renderizar el fondo de toda la pestaña a partir de `obtenerInfoEstadoBiblioteca(resumen.estadoCalculado.estadoVisual).fondo` (`biblioteca_danada.webp`, `biblioteca_parcial.webp`, `biblioteca_restaurada.webp`) dentro del contenedor panorámico con centrado inicial vía `requestAnimationFrame` (idéntico al `useEffect` de `VistaPueblo.tsx` líneas 185–197).
    - Añadir transición suave (`motion` / `opacity`, respetando `useReducedMotion()`) cuando el estado visual cambia tras registrar o completar un libro, y un estado *fallback* limpio con `ImageOff` si la imagen falla al cargar.

- [x] **`T-01.3` — Diseñar el HUD flotante superior de restauración y vínculo**
  - **Archivos:** `src/features/biblioteca/VistaBiblioteca.tsx`
  - **Detalle:**
    - Posicionar una cabecera flotante `pointer-events-none` superior (espejando `VistaPueblo.tsx` líneas 481–565) con tarjetas compactas `backdrop-blur-md`:
      1. **Estado y etapa** (`Dañada 1/3`, `Parcialmente restaurada 2/3`, `Recuperada 3/3`) + porcentaje (`porcentajeProgreso%`).
      2. **Minutos efectivos** (`resumen.estadoCalculado.minutosEfectivos` y desglose).
      3. **Libros completados** (`resumen.librosCompletados`).
      4. **Vínculo con la Bibliotecaria** (`Nv. X` + puntos en nivel actual).
    - Hacer clicable la tarjeta de estado (o añadir un botón discreto de información) para abrir un modal compacto con las barras completas de restauración, el próximo hito exacto (`minutosObjetivoSiguiente` o `librosObjetivoSiguiente`) y el recordatorio de privacidad local (`RNF-06`).

- [x] **`T-01.4` — Ubicar hotspots interactivos sobre el escenario de la Biblioteca**
  - **Archivos:** `src/features/biblioteca/VistaBiblioteca.tsx` (y opcionalmente coordenadas en `src/content/edificios.json` o constantes tipadas en `portadas.ts`)
  - **Detalle:**
    - Reutilizar el estilo interactivo de hotspots (`min-h-11`, `backdrop-blur`, foco visible, posicionamiento porcentual `left`/`top` sobre el lienzo 16:9):
      1. **Estante — Botón «Añadir libro»:** ubicado sobre uno de los estantes visibles del fondo; al hacer clic abre `DialogoFormularioLibro` (`libroEditar = null`) como ventana emergente directamente dentro de la Biblioteca.
      2. **Apartado de lectura — Botón «Libros»:** ubicado en otra zona diferenciada del escenario (mostrando insignia con el conteo de libros cargados o en lectura); al hacer clic abre el nuevo modal de catálogo `ModalCatalogoLibros`.
    - Centralizar las coordenadas `%` de ambos hotspots en una configuración clara para poder recalibrarlas fácilmente si el cliente entrega una nueva ilustración de biblioteca.

- [x] **`T-01.5` — Crear el modal de catálogo «Libros» (`ModalCatalogoLibros.tsx`)**
  - **Archivos:** `[NUEVO] src/features/biblioteca/ModalCatalogoLibros.tsx`, `src/features/biblioteca/VistaBiblioteca.tsx`
  - **Detalle:**
    - Basado en `DialogoModal` con ancho cómodo (`w-[min(94vw,52rem)]`).
    - Incluir en la vista de lista del modal:
      - Filtro de estado (`En lectura`, `Colección completada`, `Todos`) con conteo por pestaña.
      - Campo de búsqueda por título o autor.
      - Botón rápido **«Añadir libro»** en el estado vacío (si aún no hay libros cargados) y aviso compacto de privacidad local (`Lock`).
      - Grilla/lista de tarjetas clicables con portada, título, autor, insignia de estado, barra compacta de avance de páginas (`paginaActual / paginasTotales`) y minutos acumulados.

- [x] **`T-01.6` — Implementar el flujo de detalle y actualización de progreso al hacer clic en un libro** *(Diseño sujeto a cambios)*
  - **Archivos:** `src/features/biblioteca/ModalCatalogoLibros.tsx`, `src/features/biblioteca/TarjetaLibro.tsx`, `src/features/biblioteca/DialogosBiblioteca.tsx`
  - **Detalle:**
    - Al hacer clic en un libro dentro de `ModalCatalogoLibros`, transicionar dentro del **mismo `<dialog>`** a la vista **«Detalle y progreso del libro»** (con botón superior *«← Volver a libros»*), evitando apilar múltiples `<dialog>` nativos y garantizando buena ergonomía en móvil.
    - Dentro de la vista de detalle del libro seleccionado, permitir:
      - **Actualizar progreso inmediatamente:** formulario embebido o transición limpia hacia `DialogoSesionLectura` para cargar minutos leídos, páginas leídas, capítulo y reflexión privada (reutilizando `registrarSesionLectura`).
      - **Editar datos del libro** (título, autor, páginas totales siempre editables según `OPEN-11`, página actual, portada y nota final).
      - **Marcar como completado** (invocando `completarLibro` con nota final y bonificación `RN-06`).
      - **Consultar, corregir o eliminar sesiones previas** (`[P51]`, reutilizando `editarSesionLectura` y `eliminarSesionLectura`).
      - **Eliminar libro** con confirmación explícita (`eliminarLibro`).
    - Asegurar que al guardar progreso se emitan los avisos flotantes (`useAvisos`) y el fondo de la Biblioteca detrás del modal refleje en vivo cualquier salto de etapa (`danada` → `parcial` → `recuperada`).

- [x] **`T-01.7` — Integrar acciones flotantes inferiores (Diálogo con la Bibliotecaria)**
  - **Archivos:** `src/features/biblioteca/VistaBiblioteca.tsx`
  - **Detalle:**
    - Agregar en la esquina inferior derecha (espejando el patrón de `VistaPueblo.tsx` líneas 567–597) un botón flotante circular (`min-h-11 min-w-11`) para abrir el diálogo con la Bibliotecaria dentro de un `DialogoModal` con `CajaDialogo`, junto con un acceso rápido al resumen de restauración.

- [x] **`T-01.8` — Verificación de `T-01`**
  - **Criterios de aceptación:**
    - La pestaña Biblioteca muestra el fondo a pantalla completa sin barras duplicadas ni desbordamiento vertical en PC (`1280×720`) y móvil (`390×844`).
    - El hotspot **«Añadir libro»** abre el modal de creación y persiste en IndexedDB.
    - El hotspot **«Libros»** lista los libros cargados; hacer clic sobre cualquiera permite actualizar su progreso (sesiones, páginas, completar, editar, eliminar) y actualiza instantáneamente el HUD y el fondo al cruzar un umbral.
    - `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` pasan sin errores.

---

### `T-02` — Modal detallado de estadísticas por Aventurero / Personaje (desde Aventureros y Pueblo)

- **Referencia:** [TASKS.md — T-02](./TASKS.md#31-rediseños-funcionales-y-ux-prioritarios-solicitados--planificados-no-ejecutados-aún) · `RF-03.1`, `RF-03.2`, `OPEN-09`, `OPEN-20`
- **Estado de diseño:** `[Propuesta vigente — sujeta a cambios]` *(confirmada como diseño base para planificar; no implementada aún)*
- **Objetivo:** Crear un modal reutilizable que muestre estadísticas detalladas de un personaje individual al hacer clic sobre él tanto en `VistaAventureros` como en la barra inferior de equipo de `VistaPueblo`.

#### Subtareas

- [x] **`T-02.1` — Crear motor puro de cálculo de estadísticas detalladas por personaje**
  - **Archivos:** `[NUEVO] src/features/personajes/estadisticasPersonaje.ts`, `[NUEVO] src/features/personajes/estadisticasPersonaje.test.ts`
  - **Detalle:**
    - Definir contrato `EstadisticasDetalladasPersonaje`:
      - **Progresión de experiencia:** `nivel`, `xpActual`, `xpSiguienteNivel`, `xpFaltante`, `porcentajeXp`, `xpTotalHistorica` *(calculada sumando `calcularXpRequeridaNivel(n)` para `1..nivel-1` + `xpActual`)*.
      - **Progresión afectiva:** `nivelVinculo`, `puntosVinculoTotales`, `puntosEnNivelActual`, `puntosPorNivel`, `puntosFaltantesVinculo`, `porcentajeVinculo`.
      - **Actividad en expediciones:** `totalExpediciones`, `completadas`, `interrumpidas`, `activas`, `tasaFinalizacionPorcentaje`, `tiempoTotalMs`, `duracionPromedioMs`, `expedicionMasLargaMs`, `xpGeneradaExpediciones`, `monedasGeneradasExpediciones`, `materialesGeneradosExpediciones`, `vinculoGeneradoExpediciones`, `ultimaExpedicionEn?`, `ultimasExpediciones` (últimas 5 ordenadas por fecha descendente) y `expedicionEnCurso?: Expedicion`.
      - **Métricas específicas según rol (`Personaje['rol']`):**
        - `'guia'`: total de misiones completadas, misiones completadas hoy y días activos con misiones.
        - `'bibliotecaria'`: total de sesiones de lectura, minutos totales leídos, páginas leídas totales y libros completados.
        - `'aventurero'`: misiones completadas que acreditaron XP y porcentaje de participación sobre el total de expediciones cerradas del jugador.
    - Escribir pruebas unitarias en `estadisticasPersonaje.test.ts` cubriendo: personaje sin actividad (ceros seguros sin `NaN`), expediciones completadas + interrumpidas + activa, cálculo de `xpTotalHistorica` multinivel y métricas por cada rol (`guia`, `aventurero`, `bibliotecaria`).

- [x] **`T-02.2` — Construir el componente reutilizable `ModalDetallePersonaje.tsx`** *(Diseño sujeto a cambios)*
  - **Archivos:** `[NUEVO] src/features/personajes/ModalDetallePersonaje.tsx`
  - **Detalle:**
    - Recibe `{ personaje: Personaje | null; abierto: boolean; origen: 'aventureros' | 'pueblo'; onCerrar: () => void; }` y consulta reactivamente (o recibe) las colecciones necesarias (`expediciones`, `misiones`, `libros`, `registrosLectura`) + metadatos de `src/content/personajes.json`.
    - Estructura visual sobre `DialogoModal` (`className="w-[min(94vw,42rem)]"`):
      1. **Cabecera del personaje:** retrato ampliado (`h-20 w-20` o superior con `resolverCandidatosSprite` + expresión actual + fallback), nombre, insignia de rol, descripción y badge en vivo si está actualmente en expedición (con actividad y tiempo restante).
      2. **Bloque de doble progresión (`OPEN-09`):** barras detalladas de **Experiencia (XP)** (nivel, avance, XP faltante y total histórico) y **Vínculo afectivo** (nivel afectivo, puntos actuales/faltantes y total acumulado).
      3. **Grilla de estadísticas de expediciones:** total, completadas vs. interrumpidas, tasa de finalización (%), tiempo total, duración promedio, expedición más larga y recursos aportados (XP, monedas, materiales).
      4. **Sección específica de rol:** indicadores concretos de `guia`, `aventurero` o `bibliotecaria` (sin inventar atributos de combate aún no aprobados en `OPEN-09`).
      5. **Últimas expediciones del personaje:** lista compacta (hasta 5) con actividad, fecha, duración y estado.
      6. **Pie con acciones:** botón *«Enviar a expedición»* (`#/expedicion` — y `#/expedicion?personajeId=<id>` al completarse `T-05`) y, cuando `origen === 'pueblo'`, enlace secundario *«Ver todos en Aventureros»* (`#/aventureros`).

- [x] **`T-02.3` — Integrar el modal detallado en `VistaAventureros.tsx`**
  - **Archivos:** `src/features/personajes/VistaAventureros.tsx`, `src/ui/contenedores/ContenedorPersonaje.tsx`
  - **Detalle:**
    - Añadir estado `personajeSeleccionadoId: string | null` en `VistaAventureros.tsx` (resolviendo el objeto actualizado desde `personajesOrdenados` para mantener reactividad en vivo con `useLiveQuery`).
    - Permitir hacer clic en cada tarjeta de aventurero (usando un `<button type="button">` semántico de cobertura completa o cabecera/acción explícita *«Ver estadísticas detalladas»* con `cursor-pointer`, hover de borde `border-acento` y soporte completo de teclado `Enter`/`Space`, evitando anidar controles interactivos inválidos).
    - Montar `<ModalDetallePersonaje origen="aventureros" ... />` al final de la vista.

- [x] **`T-02.4` — Integrar el mismo modal desde la barra inferior de `VistaPueblo.tsx`**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`
  - **Detalle:**
    - En `<nav aria-label="Equipo en el pueblo">` (actualmente líneas 599–650 de `VistaPueblo.tsx`), reemplazar el enlace `<a href="#/aventureros">` de cada ítem de `personajesEnBarra` por un `<button type="button">` accesible (`aria-label={`Ver estadísticas detalladas de ${pj.nombre}`}`) que establezca `setPersonajeDetalleId(pj.id)` y abra `<ModalDetallePersonaje origen="pueblo" ... />`.
    - Mantener el hotspot **«Aventureros»** del mapa (`left: 14%, top: 54%`) apuntando a `#/aventureros` y el enlace dentro del modal para quien quiera ver la pestaña completa.
    - Verificar que la grilla de `personajesEnBarra` siga adaptándose limpiamente si en el futuro se muestran hasta 5 acompañantes activos (`OPEN-20`).

- [x] **`T-02.5` — Verificación de `T-02`**
  - **Criterios de aceptación:**
    - `estadisticasPersonaje.test.ts` pasa al 100% en Vitest.
    - Al hacer clic en cualquier personaje en `#/aventureros` se abre su modal detallado con datos consistentes con IndexedDB.
    - Al hacer clic en cualquier personaje en la barra inferior de `#/pueblo` se abre exactamente el mismo modal sin salir de la escena del Pueblo.
    - Cerrar con `Esc`, botón `X` o clic fuera restaura correctamente el foco al elemento disparador.

---

### `T-27` — Esqueleto reutilizable de cinemáticas estilo Novela Visual y cinemática básica inicial de prueba

- **Referencia:** [TASKS.md — T-27](./TASKS.md#31-rediseños-funcionales-y-ux-prioritarios-solicitados--planificados-no-ejecutados-aún) · [Auditoria_Dudas_Cliente.md — OPEN-21](../docs/Auditoria_Dudas_Cliente.md#L25-L30) · `RF-06`, `SRC-01 [P57]`, `OPEN-06`, `DEC-05`
- **Estado de diseño:** `[Propuesta vigente — demo para validar con el cliente]` *(no implementada aún)*
- **Objetivo:** Construir un motor/esqueleto reutilizable de cinemáticas estilo novela visual para toda la aplicación —paisaje ilustrado de fondo a pantalla completa, cuadro de diálogo inferior oscuro (gris/negro), sprite del personaje hablante en pantalla y transición dinámica cuando alternan múltiples personajes— acompañado de una **cinemática básica inicial de prueba** para mostrársela al cliente (marco de referencia: pocas cinemáticas de 1 a 5 minutos según `OPEN-21`).

#### Subtareas

- [x] **`T-27.1` — Definir el modelo *data-driven* de cinemáticas y lógica pura de reproducción**
  - **Archivos:** `[NUEVO] src/domain/cinematicas.ts`, `[NUEVO] src/domain/cinematicas.test.ts`
  - **Detalle:**
    - Definir tipos TypeScript sin `enum` nativos (`erasableSyntaxOnly: true`):
      - `PosicionEscenaCinematica = 'izquierda' | 'centro' | 'derecha'`
      - `TransicionFondoCinematica = 'corte' | 'fundido'`
      - `PersonajeEnEscena`: `{ personajeId: string; expresion?: string; posicion: PosicionEscenaCinematica }`
      - `PasoCinematica`: `{ id: string; fondo?: string; transicionFondo?: TransicionFondoCinematica; hablanteId: string | null; expresionHablante?: string; texto: string; personajesEnPantalla: PersonajeEnEscena[]; pausaSugeridaMs?: number }`
      - `Cinematica`: `{ id: string; titulo: string; descripcion?: string; categoria: 'introduccion' | 'vinculo' | 'edificio' | 'evento' | 'demo'; repetible: boolean; pasos: PasoCinematica[] }`
    - Implementar funciones puras:
      - `obtenerFondoEfectivoPaso(pasos, indice)`: hereda el último `fondo` declarado en pasos anteriores para evitar repetirlo en cada línea del guion.
      - `resolverActoresPaso(paso)`: marca qué personaje(s) en pantalla están activos (`personajeId === paso.hablanteId`), aplica `expresionHablante` si corresponde y garantiza un orden estable de render para animaciones.
      - `validarCinematica(cinematica)`: comprueba que tenga al menos 1 paso con texto válido y posiciones válidas.
      - Compatibilidad con el marcador `{{nombreJugador}}` (`OPEN-22` / `T-28`) en `texto` para que los personajes se dirijan al protagonista por su nombre.
    - Cubrir todo con pruebas unitarias en `src/domain/cinematicas.test.ts`.

- [x] **`T-27.2` — Construir el componente reutilizable `ReproductorCinematica.tsx` (escena + personajes dinámicos + caja oscura inferior)**
  - **Archivos:** `[NUEVO] src/ui/contenedores/ReproductorCinematica.tsx`
  - **Detalle:**
    - Renderizar como capa inmersiva de pantalla completa (`<dialog>` nativo a pantalla completa o overlay accesible con trampa de foco y `aria-modal="true"`), desacoplada de cualquier vista concreta para reutilizarse en toda la app:
      1. **Capa de paisaje de fondo:** ocupa el 100% del viewport (`object-cover`) usando `resolverRutaFondo(fondoEfectivo)`, con transición suave de fundido (`motion` / `AnimatePresence`, instantánea si `useReducedMotion()` es `true`) al cambiar de escenario y degradado inferior sutil para reforzar la lectura.
      2. **Capa de personajes con transición dinámica entre hablantes:**
         - Muestra los personajes presentes en `personajesEnPantalla` sobre el paisaje y por encima de la caja de diálogo, distribuidos por `posicion` (`izquierda`, `centro`, `derecha`) y responsivos en móvil (si hay más de 1 en pantalla angosta, prioriza foco/encuadre en el hablante activo sin recortar texto).
         - Utiliza `AnimatePresence` + `motion.figure` (con `layout` / `initial` / `animate` / `exit` respetando `useReducedMotion()`):
           - Entrada/salida fluida cuando un personaje aparece o abandona la escena (desplazamiento sutil + opacidad).
           - **Cambio dinámico entre múltiples hablantes:** el personaje que habla pasa al primer plano visual (`z-20`, `opacity: 1`, `scale: 1`, luminosidad plena), mientras los demás personajes en escena se atenúan suavemente (`z-10`, `opacity: 0.65`, `scale: 0.94`, `filter: brightness(0.72)`), creando sensación real de novela visual al alternar diálogo.
         - Resuelve cada sprite vía `resolverCandidatosSprite(def.sprite, expresion)` con fallback limpio si falta la variante de expresión.
      3. **Cuadro de diálogo inferior oscuro (gris/negro):**
         - Anclado en el borde inferior (`inset-x-0 bottom-0`), con superficie oscura semitransparente (`var(--cinematica-caja-fondo)` + `backdrop-blur-md`) y borde discreto que garantizan alto contraste independientemente de si el usuario usa tema claro u oscuro.
         - Placa superior izquierda con el **nombre del personaje hablante** (y rol opcional), omitida en líneas de narrador (`hablanteId: null`).
         - Área de texto legible con revelado progresivo opcional (*typewriter* respetando `useReducedMotion()`; primer clic/tecla completa la línea y el segundo avanza).
         - Barra de controles en el pie/esquina: **Anterior**, **Siguiente / Finalizar**, **Saltar cinemática**, contador de progreso (`X / N`) y atajos de teclado (`Enter` / `Space` / `ArrowRight`, `ArrowLeft`, `Escape`).

- [x] **`T-27.3` — Definir tokens visuales de cinemática en `src/ui/tema.css`**
  - **Archivos:** `src/ui/tema.css`
  - **Detalle:** Agregar variables semánticas dedicadas (`--cinematica-caja-fondo`, `--cinematica-caja-borde`, `--cinematica-placa-fondo`, `--cinematica-texto`, `--cinematica-texto-secundario`, `--cinematica-velo-fondo`) calibradas para mantener contraste WCAG AA (≥ 4.5:1) sobre paisajes luminosos u oscuros.

- [x] **`T-27.4` — Crear proveedor/hook global `useCinematica` y persistencia de cinemáticas vistas**
  - **Archivos:** `[NUEVO] src/ui/contenedores/ProveedorCinematica.tsx`, `src/App.tsx`, `src/db/operaciones.ts`
  - **Detalle:**
    - Envolver la app (junto a `<ProveedorAvisos>`) en `<ProveedorCinematica>` exponiendo `{ reproducirCinematica(id, opciones?), cerrarCinematica(), cinematicaActiva }` para que cualquier módulo (`Pueblo`, `Biblioteca`, `Aventureros`, `Expedición`, futuros desbloqueos de `T-21`) pueda lanzar una cinemática por ID sin duplicar estado ni markup.
    - Al finalizar o saltar una cinemática no repetible automáticamente, registrar `cinematica-${id}` en `estadoJugador.eventosVistosIds` reutilizando `marcarEventosVistos` (sin requerir nueva tabla ni migración de BD en el MVP), permitiendo igualmente relanzarla manualmente como replay o demo.

- [x] **`T-27.5` — Crear el catálogo `src/content/cinematicas.json` con la cinemática básica inicial de prueba**
  - **Archivos:** `[NUEVO] src/content/cinematicas.json`
  - **Detalle:**
    - Definir la cinemática de prueba `id: "intro-demo"` (*«Llegada al pueblo (Demo)»*, `categoria: "demo"`, `repetible: true`) de ~8–10 pasos con textos provisionales claros para evaluación del cliente (compatibles con `{{nombreJugador}}` de `OPEN-22` / `T-28` para dirigirse al protagonista por su nombre), ejercitando todos los pilares del esqueleto usando únicamente assets ya presentes en el repositorio:
      1. Apertura sobre `pueblo_principal.webp` con texto breve de narrador (`hablanteId: null`).
      2. Entrada de la **Guía** (`guia.webp`, posición `centro`) presentando el pueblo.
      3. Entrada de la **Aventurera** (`aventurera.webp`, posición `derecha`) desplazando a la Guía hacia `izquierda` y mostrando **alternancia dinámica entre dos hablantes**.
      4. Transición de fondo (`fundido`) hacia `biblioteca_danada.webp` con aparición de la **Bibliotecaria** (`bibliotecaria.webp`) y cierre breve de invitación al recorrido.

- [x] **`T-27.6` — Conectar disparador visible para probar y mostrar la cinemática al cliente**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`
  - **Detalle:** Añadir un botón accesible *«Ver cinemática inicial (demo)»* dentro del modal **«Diálogos del pueblo»** (y opcionalmente un acceso directo temporal en la primera visita si se habilita) que invoque `reproducirCinematica('intro-demo')` para poder mostrársela al cliente sin fricción y recabar feedback para cerrar `OPEN-21` y `OPEN-06`.

- [x] **`T-27.7` — Verificación de `T-27`**
  - **Criterios de aceptación:**
    - `src/domain/cinematicas.test.ts` pasa al 100% en Vitest.
    - La cinemática `intro-demo` se abre desde el Pueblo, ocupa toda la pantalla con el paisaje ilustrado, muestra el cuadro oscuro inferior legible y realiza transiciones dinámicas fluidas al entrar personajes, cambiar de hablante (activo vs. atenuado) y cambiar de fondo (`pueblo_principal.webp` → `biblioteca_danada.webp`).
    - Funciona tanto en PC (`1280×720`) como en móvil (`390×844`), con teclado (`Enter`, `Space`, `ArrowLeft`, `ArrowRight`, `Escape`), botón *Saltar* y respeto total a `prefers-reduced-motion`.
    - `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` finalizan sin errores.

---

### `T-28` — Registro del nombre del protagonista (estilo novela visual) y personalización de diálogos

- **Referencia:** [TASKS.md — T-28](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · [Auditoria_Dudas_Cliente.md — OPEN-22](../docs/Auditoria_Dudas_Cliente.md) · `DEC-06`, `RF-06`, `T-06`, `T-07`, `T-27`

#### Subtareas

- [x] **`T-28.1` — Persistir `nombreJugador?: string` en `EstadoJugador` y validación en dominio**
  - **Archivos:** `src/domain/tipos.ts`, `src/domain/validacion.ts`, `src/domain/validacion.test.ts`, `src/db/operaciones.ts`, `src/db/operaciones.test.ts`, `src/db/respaldo.ts`, `src/db/respaldo.test.ts`, `docs/Esquema_BD_Dbdiagram.md`
  - **Detalle:** Agregar `nombreJugador?: string` a `EstadoJugador` (retrocompatible, sin requerir nueva versión de índices en Dexie al no indexarse el campo; actualizar [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md) al implementar). Agregar `validarNombreJugador` en `src/domain/validacion.ts` (`trim`, no vacío, 1–40 caracteres, sin caracteres de control), implementar `guardarNombreJugador(nombre: string, base = db)` en `src/db/operaciones.ts` y asegurar preservación/validación opcional en `src/db/respaldo.ts`.
- [x] **`T-28.2` — Helper puro de interpolación de diálogos con el nombre del protagonista**
  - **Archivos:** `[NUEVO] src/domain/interpolacionTexto.ts`, `[NUEVO] src/domain/interpolacionTexto.test.ts`, `src/content/dialogos.json`
  - **Detalle:** Implementar `interpolarNombreJugador(texto: string, nombreJugador?: string, respaldo = 'Aventurero/a'): string` reemplazando `{{nombreJugador}}` como texto plano seguro (con pruebas unitarias) y actualizar los textos provisionales de `src/content/dialogos.json` para dirigirse al protagonista con `{{nombreJugador}}`.
- [x] **`T-28.3` — Captura inicial sin fricción del nombre y edición posterior**
  - **Archivos:** `[NUEVO] src/features/pueblo/DialogoNombreJugador.tsx`, `src/features/pueblo/VistaPueblo.tsx`, `src/features/historial/VistaHistorial.tsx`
  - **Detalle:** Al iniciar por primera vez sin `nombreJugador`, abrir un `DialogoModal` accesible estilo novela visual (con saludo breve de la Guía) que pida únicamente el nombre (`<label htmlFor>`, `min-h-11`, sin campos extra ni login), y ofrecer edición posterior del nombre desde el panel de ajustes/respaldo o cabecera del Pueblo sin perder progreso.
- [x] **`T-28.4` — Integrar personalización en bienvenidas, diálogos y cinemáticas**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`, `src/features/biblioteca/VistaBiblioteca.tsx`, `src/ui/contenedores/CajaDialogo.tsx` (y `ReproductorCinematica.tsx` en `T-27`)
  - **Detalle:** Aplicar `interpolarNombreJugador` en todas las líneas de bienvenida, diálogos de personajes y pasos de cinemáticas para que todos los personajes se dirijan directamente al usuario por su nombre.
- [x] **`T-28.5` — Verificación de `T-28`**
  - **Criterios de aceptación:** La primera entrada solicita solo el nombre, persiste en IndexedDB y en el respaldo JSON, todos los personajes se dirigen al usuario por su nombre, editar el nombre actualiza los diálogos inmediatamente sin afectar el progreso, y pasan `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.

---

### `T-29` — Panel desplegable / modal de misiones del día desde el tablón del Pueblo

- **Referencia:** [TASKS.md — T-29](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-01`, `RF-04.1`, `VistaPueblo.tsx`, `VistaMisiones.tsx`
- **Objetivo:** Evitar que el clic sobre el hotspot **«Misiones»** del tablón en `VistaPueblo` redirija inmediatamente a `#/misiones`; en su lugar, mostrar un panel desplegable / emergente accesible con las misiones asignadas al día y sus respectivos estados.

#### Subtareas

- [x] **`T-29.1` — Convertir el hotspot «Misiones» en disparador de panel emergente in situ**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`
  - **Detalle:** Reemplazar el enlace `<a href="#/misiones">` del hotspot **«Misiones»** por un `<button type="button">` que abra un desplegable/panel emergente accesible (`DialogoModal` con `cerrarAlClickFuera` o `popover` nativo con fallback, cierre por `Esc` y retorno de foco al hotspot) sin salir de la escena del Pueblo.
- [x] **`T-29.2` — Construir la vista de misiones asignadas al día dentro del panel**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx` (o componente dedicado reutilizable)
  - **Detalle:** Listar las misiones del día actual y pendientes vencidas con insignias claras de estado (`Pendiente`, `Completada` y `Pospuesta`), prioridad `Del día`, resumen de conteo, estado vacío amigable y enlace secundario discreto *«Gestionar tablero completo»* hacia `#/misiones`.
- [x] **`T-29.3` — Verificación de `T-29`**
  - **Criterios de aceptación:** Hacer clic en el tablón de misiones abre el desplegable/panel sin redirigir, muestra todas las misiones asignadas al día con su estado, funciona correctamente en escritorio (`1280×720`) y móvil (`390×844`) con teclado (`Enter`, `Space`, `Esc`), y pasan `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.

---

### `T-30` — Inmutabilidad de misiones completadas (bloquear edición y eliminación en dominio y UI)

- **Referencia:** [TASKS.md — T-30](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-01.3`, `RN-02`, `RNF-01`, `src/db/operaciones.ts`, `src/ui/componentes/TarjetaMision.tsx`, `src/features/misiones/VistaMisiones.tsx`
- **Objetivo:** Proteger la integridad de IndexedDB impidiendo editar o eliminar misiones ya finalizadas (`estado === 'completada'`), evitando desbalances con la experiencia, monedas y vínculo ya acreditados.

#### Subtareas

- [x] **`T-30.1` — Blindar `editarMision` y `eliminarMision` en `src/db/operaciones.ts`**
  - **Archivos:** `src/db/operaciones.ts`
  - **Detalle:** Validar antes de mutar que `existente.estado !== 'completada'`. Si la misión ya está completada, lanzar un error explícito en español explicando que no puede editarse ni eliminarse para preservar la coherencia con las recompensas acreditadas.
- [x] **`T-30.2` — Ocultar controles de edición y borrado en misiones completadas**
  - **Archivos:** `src/ui/componentes/TarjetaMision.tsx`, `src/features/misiones/VistaMisiones.tsx`
  - **Detalle:** Ocultar los botones **«Editar»** y **«Eliminar»** en `TarjetaMision.tsx` cuando `esCompletada` sea `true`, y agregar guarda defensiva en `VistaMisiones.tsx` (`abrirEdicion` y `setMisionAEliminar`) para impedir abrir modales de edición/eliminación sobre misiones completadas. Mantener disponibles las acciones de edición, posposición y eliminación en misiones `pendiente` y `pospuesta` (`RN-02`).
- [x] **`T-30.3` — Pruebas unitarias y verificación de `T-30`**
  - **Archivos:** `src/db/operaciones.test.ts`
  - **Detalle:** Agregar pruebas unitarias validando que `editarMision` y `eliminarMision` lanzan error y dejan intacta la base de datos ante misiones completadas, mientras siguen permitiendo editar y eliminar misiones `pendiente` y `pospuesta` (`RN-02`). Validar con `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`.

---

### `T-03` — Vigilancia y notificación global de expedición vencida en toda la SPA

- **Referencia:** [TASKS.md — T-03](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-02.2`, `RNF-03`, `OPEN-03`, `OPEN-19`
- **Brecha actual:** El `useEffect` que cierra y notifica una expedición vencida solo existe en `VistaExpedicion.tsx` (líneas 238–327).

#### Subtareas

- [x] **`T-03.1` — Extraer hook global `useVigilanciaExpedicionActiva`**
  - **Archivos:** `[NUEVO] src/features/expediciones/useVigilanciaExpedicionActiva.ts`, `src/features/expediciones/relojExpedicion.ts`
  - **Detalle:** Observar la expedición `'activa'` y el reloj real (`useRelojReal`). Cuando `tiemposActiva.finalizada === true`, disparar **una sola vez por `expedicionId`** (deduplicado por `Set` en memoria + estado en BD): la notificación Web (`notificarExpedicionLista`), un `AvisoFlotante` persistente (*«¡Expedición lista! Volvé a Expedición para ver tu recompensa»*) y, según política elegida, dejar la expedición cerrada de forma idempotente (guardando un indicador de resumen pendiente de ver) o lista para reclamo sin perder datos.
- [x] **`T-03.2` — Montar el observador en `MarcoPrincipal.tsx` (o `App.tsx`) y evitar duplicidad con `VistaExpedicion.tsx`**
  - **Archivos:** `src/ui/layout/MarcoPrincipal.tsx`, `src/features/expediciones/VistaExpedicion.tsx`
  - **Detalle:** Garantizar que el cierre automático y la notificación ocurran incluso si el usuario está navegando en Pueblo, Misiones, Biblioteca, Aventureros o Historial, y que al entrar a `VistaExpedicion` se muestre el resumen de recompensas recién obtenidas sin duplicar avisos ni acreditar dos veces (`finalizarExpedicion` ya es idempotente).
- [x] **`T-03.3` — Pruebas de escenario multi-vista y pestaña en segundo plano**
  - **Criterio de aceptación:** Iniciar expedición de 1 min, cambiar a `#/biblioteca` o `#/pueblo`, esperar el vencimiento y comprobar que se dispara la notificación Web (si está permitida) y aparece el aviso flotante inmediato sin duplicación al volver a `#/expedicion`.

---

### `T-04` — Temporizador opcional de sesión de lectura integrado en Biblioteca

- **Referencia:** [TASKS.md — T-04](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `SRC-01 [P46]`, `RF-04.2`, `RN-03`, `RNF-03`

#### Subtareas

- [x] **`T-04.1` — Modelar sesión de lectura cronometrada en curso**
  - **Archivos:** `src/domain/tipos.ts`, `src/db/baseDatos.ts` (o persistencia ligera en `estadoJugador` / `localStorage` tipado si no requiere tabla nueva; si se persiste en Dexie, incrementar a v3 + actualizar `docs/Esquema_BD_Dbdiagram.md` y `respaldo.ts`)
  - **Detalle:** Persistir `{ libroId, iniciadaEn, duracionObjetivoMs? }` para que sobrevivir a recargas o pantalla bloqueada funcione exactamente igual que las expediciones (`Date.now() - iniciadaEn`), manteniendo el temporizador 100% **opcional** (`RN-03`).
- [x] **`T-04.2` — Integrar inicio/finalización de temporizador de lectura en la Biblioteca**
  - **Archivos:** `src/features/biblioteca/ModalCatalogoLibros.tsx` (o `VistaBiblioteca.tsx`), `src/features/biblioteca/DialogosBiblioteca.tsx`
  - **Detalle:** Dentro del detalle de un libro en lectura (`T-01.6`), ofrecer *«Iniciar sesión de lectura con reloj»* (duración sugerida o libre). Mientras corre, mostrar una píldora discreta en el HUD superior de la Biblioteca con tiempo transcurrido y botón *«Terminar y registrar»*.
- [x] **`T-04.3` — Precargar los minutos reales en `DialogoSesionLectura`**
  - **Archivos:** `src/features/biblioteca/DialogosBiblioteca.tsx`
  - **Detalle:** Al detener o finalizar el temporizador, abrir `DialogoSesionLectura` con `minutosIniciales` redondeados (mínimo 1 min) y el libro/capítulo ya seleccionados para que el usuario solo complete páginas y reflexión opcional.
- [x] **`T-04.4` — Verificación unitaria y manual**
  - **Criterio de aceptación:** Iniciar lectura con reloj, recargar la página (`F5`), detener y verificar que el tiempo real se conserva y precarga correctamente sin impedir el registro manual directo.

---

### `T-05` — Preselección de personaje en Expediciones (`?personajeId=`) y parámetros de ruta consistentes

- **Referencia:** [TASKS.md — T-05](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-02.1`, `T-02`

#### Subtareas

- [x] **`T-05.1` — Extender el parser de parámetros en hash**
  - **Archivos:** `src/features/expediciones/relojExpedicion.ts`, `src/ui/layout/navegacion.ts`, `src/ui/layout/navegacion.test.ts`
  - **Detalle:** Agregar `extraerPersonajeIdDesdeHash(hash: string): string | null` (o generalizar un lector de parámetros de hash reutilizable) junto a `extraerMisionIdDesdeHash`, validando cadenas seguras no vacías.
- [x] **`T-05.2` — Conectar preselección en `VistaExpedicion.tsx`**
  - **Archivos:** `src/features/expediciones/VistaExpedicion.tsx`
  - **Detalle:** Al abrir `#/expedicion?personajeId=<id>`, validar que el personaje existe en `db.personajes` y preseleccionarlo en `participantesIds` (respetando `MAX_PARTICIPANTES`) si no hay selección manual previa.
- [x] **`T-05.3` — Enlazar desde `ModalDetallePersonaje` (`T-02`) y probar casos borde**
  - **Criterio de aceptación:** Hacer clic en *«Enviar a expedición»* desde el modal de cualquier personaje preselecciona automáticamente a ese personaje en `#/expedicion`; un `personajeId` inexistente se ignora sin error.

---

### `T-06` — Motor extensible de diálogos contextuales (`dialogos.json`) y retrato real en `CajaDialogo`

- **Referencia:** [TASKS.md — T-06](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-01.3`, `RF-02.3`, `RF-06`, `DEC-05`

#### Subtareas

- [x] **`T-06.1` — Extender el esquema de `src/content/dialogos.json` de forma retrocompatible**
  - **Archivos:** `src/content/dialogos.json`, `[NUEVO] src/domain/dialogos.ts`, `[NUEVO] src/domain/dialogos.test.ts`
  - **Detalle:** Mantener la clave `bienvenida` intacta y sumar secciones opcionales indexadas por evento (`misionCompletada`, `expedicionIniciada`, `expedicionCompletada`, `expedicionInterrumpida`, `lecturaRegistrada`, `libroCompletado`, `bibliotecaRestaurada`, `subidaNivel`, `subidaVinculo`), cada una con arreglos de `{ personajeId, expresion?, texto }` (textos provisionales marcados como editables por el cliente bajo `DEC-05` y compatibles con el marcador `{{nombreJugador}}` de `T-28`). Crear selector puro `obtenerDialogoEvento(evento, contexto)` con rotación determinista o aleatoria segura y fallback.
- [x] **`T-06.2` — Renderizar sprite real del hablante en `CajaDialogo.tsx`**
  - **Archivos:** `src/ui/contenedores/CajaDialogo.tsx`
  - **Detalle:** Extender `LineaDialogo` con `sprite?: string` y usar `resolverCandidatosSprite(lineaActual.sprite, lineaActual.expresion)` para mostrar el retrato real del personaje dentro del recuadro de avatar (líneas 58–63 de `CajaDialogo.tsx`, hoy solo iniciales), cayendo a iniciales únicamente si falta o falla el archivo.
- [x] **`T-06.3` — Conectar diálogos contextuales en resultados clave**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`, `src/features/expediciones/VistaExpedicion.tsx`, `src/features/biblioteca/VistaBiblioteca.tsx`, `src/features/misiones/VistaMisiones.tsx`
  - **Detalle:** Mostrar la línea reactiva correspondiente en la tarjeta de regreso de expedición (`VistaExpedicion`), en el diálogo de la Bibliotecaria (`VistaBiblioteca`) y opcionalmente al completar misiones, sin agregar clics bloqueantes (`RNF-02`).

---

### `T-07` — Flujo conversacional guiado de planificación diaria con la Guía

- **Referencia:** [TASKS.md — T-07](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-01.1`, `RF-01.2`, `SRC-01 [P15]`–`[P17]`, `OPEN-07`

#### Subtareas

- [x] **`T-07.1` — Diseñar máquina de pasos del asistente de planificación**
  - **Archivos:** `[NUEVO] src/features/misiones/AsistentePlanificacion.tsx`
  - **Detalle:** Modal guiado por la Guía (usando `DialogoModal` + retrato/diálogo de la Guía en 4 pasos breves y saltables):
    1. **Objetivos del día:** añadir 1..N títulos rápidos con `Enter`.
    2. **Prioridad del día:** marcar cuál(es) serán `prioridad: 'del_dia'` (×1,5).
    3. **Dificultad estimada:** asignar `baja` / `media` / `alta` viendo la recompensa estimada en vivo (`calcularRecompensaMision`).
    4. **Confirmación:** creación en lote en IndexedDB (`crearMisionesEnLote` en `operaciones.ts` dentro de una única transacción `rw`).
- [x] **`T-07.2` — Integrar puntos de entrada sin romper la bienvenida única diaria (`OPEN-07`)**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`, `src/features/misiones/VistaMisiones.tsx`, `src/db/operaciones.ts`
  - **Detalle:** Conectar el botón *«Planificar misiones»* de la bienvenida diaria en `VistaPueblo` y un botón secundario *«Planificar con la Guía»* en `VistaMisiones` (manteniendo siempre visible el formulario de alta rápida actual).
- [x] **`T-07.3` — Verificación transaccional y UX**
  - **Criterio de aceptación:** Completar el asistente crea todas las misiones atómicamente, registra la bienvenida diaria si corresponde y permite cancelar o editar cualquier objetivo sin penalización (`RN-02`).

---

### `T-08` — Enriquecimiento del Historial, estadísticas periódicas y exportación legible del Diario

- **Referencia:** [TASKS.md — T-08](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RF-05.1`, `RF-05.2`, `OPEN-13`, `RNF-06`

#### Subtareas

- [x] **`T-08.1` — Mostrar nombres reales de participantes en expediciones del Historial**
  - **Archivos:** `src/features/historial/eventosHistorial.ts`, `src/features/historial/VistaHistorial.tsx`
  - **Detalle:** Pasar `personajes` a `construirEventosHistorial` para resolver `expedicion.personajesIds` a sus nombres visibles (ej. *«Participantes: Aventurera, Guía»*) en lugar de `Participantes: 2` (líneas 167–168 actuales).
- [x] **`T-08.2` — Agregar filtros por período y filtro exclusivo de reflexiones**
  - **Archivos:** `src/features/historial/VistaHistorial.tsx`, `src/features/historial/eventosHistorial.ts`
  - **Detalle:** Sumar selector de período (`7 días`, `30 días`, `Este mes`, `Todo`), interruptor *«Solo con reflexión privada»* (que también busque dentro del texto de `evento.reflexion`) y tarjetas de resumen para el período filtrado (minutos enfocados, misiones y sesiones).
- [x] **`T-08.3` — Exportación legible del diario e historial a Markdown y CSV**
  - **Archivos:** `[NUEVO] src/features/historial/exportacionLegible.ts`, `[NUEVO] src/features/historial/exportacionLegible.test.ts`, `src/features/historial/VistaHistorial.tsx`
  - **Detalle:** Generar descargas locales en **Markdown** (diario de libros completados, reflexiones ordenadas por fecha y resumen de logros) y **CSV** (tabla plana con escapado RFC 4180 de comillas/saltos de línea) complementando el respaldo técnico JSON existente en `respaldo.ts`.

---

### `T-09` — Robustecimiento de `respaldo.ts`, integridad referencial y gestión segura de almacenamiento local

- **Referencia:** [TASKS.md — T-09](./TASKS.md#32-funcionalidades-pendientes-del-producto-independientes-del-cliente) · `RNF-01`, `DEC-06`, `OPEN-12`, `OPEN-13`

#### Subtareas

- [x] **`T-09.1` — Endurecer `validarRespaldo` con enums e integridad referencial**
  - **Archivos:** `src/db/respaldo.ts`, `src/db/respaldo.test.ts`
  - **Detalle:** Validar dominios cerrados (`prioridad`, `dificultad`, `estado` de misiones/expediciones/libros, `rol` de personajes, `estadoVisual` y `tipo` de edificios), tipos de strings requeridos (`titulo`, `actividad`, `nombre`) y coherencia referencial (`registrosLectura.libroId` debe apuntar a un `libro.id` presente en el respaldo; `expediciones.personajesIds` debe ser arreglo de strings válidos), reportando errores en español claros por tabla y número de registro.
- [x] **`T-09.2` — Manejo de cuota IndexedDB y utilidad de diagnóstico de almacenamiento**
  - **Archivos:** `src/db/respaldo.ts`, `src/features/historial/VistaHistorial.tsx`
  - **Detalle:** Mostrar espacio estimado ocupado si `navigator.storage?.estimate` está disponible, y capturar `QuotaExceededError` al subir portadas o escribir registros dando un mensaje claro que recomiende exportar respaldo o reducir tamaño de portadas.
- [x] **`T-09.3` — Opción protegida de reinicio limpio de datos locales**
  - **Archivos:** `src/db/operaciones.ts`, `src/features/historial/VistaHistorial.tsx`
  - **Detalle:** Añadir función atómica `reiniciarDatosLocales(base = db)` que limpie las tablas y vuelva a ejecutar `inicializarBaseDatos(base)`, expuesta dentro del panel desplegable de respaldo en `VistaHistorial` con modal de doble confirmación (recomendando exportar respaldo JSON antes).

---

### `T-10` — Consolidación de lógica duplicada en `src/domain/` y utilidades compartidas

- **Referencia:** [TASKS.md — T-10](./TASKS.md#33-stack-tecnológico-arquitectura-rendimiento-y-calidad-independientes-del-cliente)

#### Subtareas

- [ ] **`T-10.1` — Centralizar recolección de fechas activas y duración acreditable de expedición**
  - **Archivos:** `src/domain/rachas.ts`, `src/domain/recompensas.ts`, `src/db/operaciones.ts`, `src/features/expediciones/relojExpedicion.ts`, `src/features/historial/eventosHistorial.ts`, `src/features/personajes/VistaAventureros.tsx`
  - **Detalle:** Exportar una única función `recolectarFechasActivas(misiones, expediciones, registrosLectura)` en `src/domain/rachas.ts` y una única `obtenerDuracionAcreditableExpedicionMs(expedicion)` + `calcularVinculoSesionLectura(minutos)` en `src/domain/recompensas.ts` (o `biblioteca.ts`), eliminando las 3–4 copias hoy dispersas.
- [ ] **`T-10.2` — Eliminar reimplementación local de formato de fecha en `TarjetaMision.tsx`**
  - **Archivos:** `src/ui/componentes/TarjetaMision.tsx`
  - **Detalle:** Reemplazar la función privada `formatearFechaDDMMAAAA` (líneas 52–58) importando directamente desde `src/domain/fechas.ts`.
- [ ] **`T-10.3` — Unificar helpers de presentación de personajes**
  - **Archivos:** `[NUEVO] src/features/personajes/presentacionPersonaje.ts`, `src/features/pueblo/VistaPueblo.tsx`, `src/features/personajes/VistaAventureros.tsx`, `src/ui/contenedores/ContenedorPersonaje.tsx`, `src/ui/contenedores/CajaDialogo.tsx`
  - **Detalle:** Centralizar `ETIQUETAS_ROL`, `RESUMEN_ROL`, `ORDEN_PERSONAJES`, `ordenarPersonajes`, `obtenerExpresionPersonaje` y `obtenerIniciales` en un solo módulo tipado, eliminando inconsistencias (ej. `'Aventurero'` vs `'Aventurero/a'`) y simplificando `T-02`.
- [ ] **`T-10.4` — Verificación de regresión**
  - **Criterio de aceptación:** Cero funciones duplicadas, todos los tests existentes + nuevos tests de helpers centralizados en verde, `npm run lint` y `npm run typecheck` en 0 errores.

---

### `T-11` — Code splitting por vista y optimización del bundle en Vite

- **Referencia:** [TASKS.md — T-11](./TASKS.md#33-stack-tecnológico-arquitectura-rendimiento-y-calidad-independientes-del-cliente) · Build actual: chunk `index` en `612.56 kB > 500 kB`

#### Subtareas

- [ ] **`T-11.1` — Implementar carga diferida (`React.lazy` + `Suspense`) por vista en `App.tsx`**
  - **Archivos:** `src/App.tsx`
  - **Detalle:** Mantener `VistaPueblo` eager (pantalla inicial) o lazy con fallback accesible liviano, y cargar bajo demanda `VistaMisiones`, `VistaExpedicion`, `VistaAventureros`, `VistaBiblioteca`, `VistaHistorial` y `VistaNoEncontrada`.
- [ ] **`T-11.2` — Configurar `manualChunks` en `vite.config.ts`**
  - **Archivos:** `vite.config.ts`
  - **Detalle:** Separar dependencias estables (`vendor-react`, `vendor-dexie`, `vendor-motion`, `vendor-icons`) en `build.rollupOptions.output.manualChunks` para optimizar caché del navegador y eliminar la advertencia de Vite de chunk > 500 kB.
- [ ] **`T-11.3` — Auditar peso y dimensiones de imágenes `.webp` en `public/assets/`**
  - **Archivos:** `public/assets/fondos/*`, `public/assets/personajes/*`
  - **Detalle:** Verificar tamaños de archivo y añadir atributos `decoding="async"` / `loading="lazy"` donde corresponda (evitando `lazy` en la imagen hero LCP de Pueblo/Biblioteca).
- [ ] **`T-11.4` — Verificación de build**
  - **Criterio de aceptación:** `npm run build` finaliza con exit 0 y **sin advertencias** de chunks superiores a 500 kB; la navegación entre las 6 vistas en `npm run preview` permanece instantánea.

---

### `T-12` — Soporte PWA real (offline de assets, manifest e íconos propios)

- **Referencia:** [TASKS.md — T-12](./TASKS.md#33-stack-tecnológico-arquitectura-rendimiento-y-calidad-independientes-del-cliente) · `DEC-02`, `OPEN-03`

#### Subtareas

- [ ] **`T-12.1` — Crear `manifest.webmanifest` y reemplazar íconos default de Vite**
  - **Archivos:** `[NUEVO] public/manifest.webmanifest`, `index.html`, `public/favicon.svg`, `public/icons.svg` (reemplazar o limpiar si no se usa)
  - **Detalle:** Configurar `name: "Focus RPG"`, `short_name: "Focus RPG"`, `lang: "es"`, `display: "standalone"`, `start_url: "./"`, `theme_color` y `background_color` alineados con `tema.css`, más íconos SVG/PNG propios (`192×192`, `512×512`).
- [ ] **`T-12.2` — Incorporar Service Worker con caché offline del app shell y `public/assets/`**
  - **Archivos:** `package.json`, `vite.config.ts` (vía `vite-plugin-pwa` o SW nativo en `public/sw.js` registrado desde `src/main.tsx`)
  - **Detalle:** Precachear bundles JS/CSS/HTML e implementar estrategia *Cache-First* para `/assets/fondos/` y `/assets/personajes/` + aviso no intrusivo cuando haya una nueva versión lista para recargar.
- [ ] **`T-12.3` — Verificación offline real**
  - **Criterio de aceptación:** Abrir `npm run preview`, activar modo *Offline* en DevTools, recargar la página y confirmar carga completa de la app, fondos, sprites y datos IndexedDB sin errores de red.

---

### `T-13` — `ErrorBoundary` global en español y persistencia de preferencias locales

- **Referencia:** [TASKS.md — T-13](./TASKS.md#33-stack-tecnológico-arquitectura-rendimiento-y-calidad-independientes-del-cliente) · `RNF-01`, `DEC-03`

#### Subtareas

- [ ] **`T-13.1` — Implementar `LimiteErrores.tsx` (`ErrorBoundary`)**
  - **Archivos:** `[NUEVO] src/ui/componentes/LimiteErrores.tsx`, `src/App.tsx`
  - **Detalle:** Componente de clase React que capture fallos de renderizado no controlados, muestre una pantalla sobria en español con detalle técnico colapsable, botón *«Volver al Pueblo y recargar»* y botón de rescate *«Descargar respaldo JSON de emergencia»* (invocando `descargarRespaldo()`).
- [ ] **`T-13.2` — Crear módulo de preferencias locales tipadas**
  - **Archivos:** `[NUEVO] src/domain/preferencias.ts`, `[NUEVO] src/domain/preferencias.test.ts`
  - **Detalle:** Persistir de forma segura (con validación y fallback ante `localStorage` bloqueado) `{ tema: 'sistema' | 'claro' | 'oscuro', efectoEscritura: boolean, sonidoActivo: boolean }`, listo para ser consumido por `T-15`, `T-16` y `T-22`.

---

### `T-14` — Pruebas de integración de UI, smoke tests E2E y pipeline CI

- **Referencia:** [TASKS.md — T-14](./TASKS.md#33-stack-tecnológico-arquitectura-rendimiento-y-calidad-independientes-del-cliente)

#### Subtareas

- [ ] **`T-14.1` — Configurar entorno DOM de Vitest para pruebas de componentes React**
  - **Archivos:** `package.json`, `vite.config.ts`
  - **Detalle:** Agregar `@testing-library/react`, `@testing-library/user-event` y `happy-dom` (manteniendo `environment: 'node'` por defecto y usando anotación `@vitest-environment happy-dom` o `projects` en Vitest para `*.test.tsx`), asegurando mock limpio de `HTMLDialogElement.prototype.showModal` / `close` si el entorno DOM lo requiere.
- [ ] **`T-14.2` — Escribir suite de integración para flujos críticos**
  - **Archivos:** `[NUEVO] src/features/biblioteca/VistaBiblioteca.test.tsx`, `[NUEVO] src/features/personajes/ModalDetallePersonaje.test.tsx`, `[NUEVO] src/features/misiones/VistaMisiones.test.tsx`, `[NUEVO] src/features/expediciones/VistaExpedicion.test.tsx`
  - **Detalle:** Cubrir el flujo completo sobre `fake-indexeddb`: creación/completado de misión, inicio/interrupción de expedición, apertura de modal de libros y actualización de progreso en Biblioteca (`T-01`), apertura del modal detallado de personaje desde Aventureros y barra inferior de Pueblo (`T-02`).
- [ ] **`T-14.3` — Incorporar smoke tests E2E con Playwright**
  - **Archivos:** `package.json`, `[NUEVO] playwright.config.ts`, `[NUEVO] e2e/flujo-mvp.spec.ts`
  - **Detalle:** Validar en navegador real (escritorio `1280×720` y móvil `390×844`) navegación por las 6 vistas, persistencia tras `page.reload()`, hotspots de Pueblo y Biblioteca, y modales nativos `<dialog>`.
- [ ] **`T-14.4` — Crear pipeline de CI en GitHub Actions**
  - **Archivos:** `[NUEVO] .github/workflows/ci.yml`
  - **Detalle:** Ejecutar automáticamente en `push` y `pull_request`: `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` sobre Node 24.

---

### `T-15` — Selector manual de tema (Claro / Oscuro / Sistema) y refinamiento de tokens en `tema.css`

- **Referencia:** [TASKS.md — T-15](./TASKS.md#34-ux--ui-independientes-del-arte-definitivo) · `T-13`

#### Subtareas

- [ ] **`T-15.1` — Soportar sobrescritura manual de tema mediante `data-tema` en `src/ui/tema.css`**
  - **Archivos:** `src/ui/tema.css`, `index.html` (script inline mínimo anti-flash opcional)
  - **Detalle:** Aplicar tokens oscuros tanto bajo `@media (prefers-color-scheme: dark)` (cuando `:root:not([data-tema="claro"])`) como explícitamente bajo `:root[data-tema="oscuro"]`.
- [ ] **`T-15.2` — Reemplazar colores de error/peligro hardcodeados por tokens semánticos**
  - **Archivos:** `src/ui/tema.css`, `src/features/biblioteca/TarjetaLibro.tsx`, `src/features/historial/VistaHistorial.tsx`, `src/ui/componentes/MensajeErrorCampo.tsx`
  - **Detalle:** Definir `--peligro` y `--peligro-fondo` (claro/oscuro) en `@theme inline` y sustituir `red-700`/`red-400`/`#dc2626` hardcodeados para que re-tematizar siga requiriendo tocar un único archivo CSS.
- [ ] **`T-15.3` — Agregar control accesible de tema en `MarcoPrincipal.tsx`**
  - **Archivos:** `src/ui/layout/MarcoPrincipal.tsx`
  - **Detalle:** Añadir un botón/selector discreto (Claro / Oscuro / Sistema) en la barra lateral de escritorio y en un acceso compacto en móvil, sincronizado con `src/domain/preferencias.ts` (`T-13.2`).

---

### `T-16` — Evolución visual de fichas de Aventureros, novela visual y hotspots interactivos

- **Referencia:** [TASKS.md — T-16](./TASKS.md#34-ux--ui-independientes-del-arte-definitivo) · `SRC-01 [P57]`, `[P59]`

#### Subtareas

- [ ] **`T-16.1` — Mejorar jerarquía visual de fichas en `ContenedorPersonaje.tsx` y `VistaAventureros.tsx`**
  - **Archivos:** `src/ui/contenedores/ContenedorPersonaje.tsx`, `src/features/personajes/VistaAventureros.tsx`
  - **Detalle:** Ampliar el retrato del personaje (formato cabecera/busto o retrato vertical más protagonista en lugar de `56×56`), añadir insignia de estado en vivo (*«En expedición»*) y affordance clara de tarjeta clicable para abrir `ModalDetallePersonaje` (`T-02`).
- [ ] **`T-16.2` — Añadir efecto de escritura progresiva (*typewriter*) opcional en `CajaDialogo.tsx`**
  - **Archivos:** `src/ui/contenedores/CajaDialogo.tsx`
  - **Detalle:** Revelar el texto progresivamente cuando `useReducedMotion()` es `false` y la preferencia `efectoEscritura` está activa; un primer clic/tecla completa instantáneamente la línea y el siguiente avanza (cero fricción, `RNF-02`).
- [ ] **`T-16.3` — Unificar componente reutilizable `HotspotEscena.tsx` para Pueblo y Biblioteca**
  - **Archivos:** `[NUEVO] src/ui/contenedores/HotspotEscena.tsx`, `src/features/pueblo/VistaPueblo.tsx`, `src/features/biblioteca/VistaBiblioteca.tsx`
  - **Detalle:** Extraer el patrón de hotspot flotante (`CLASE_HOTSPOT`) a un componente único que soporte tanto `<a href>` como `<button type="button">`, con insignia opcional (ej. conteo de libros o etapa `1/3`), indicador discreto de interactividad y alto contraste garantizado sobre cualquier fondo.

---

### `T-17` — Auditoría integral de accesibilidad (WCAG AA) y pulido responsivo

- **Referencia:** [TASKS.md — T-17](./TASKS.md#34-ux--ui-independientes-del-arte-definitivo) · `RNF-02`

#### Subtareas

- [ ] **`T-17.1` — Verificar contraste y legibilidad sobre escenas ilustradas**
  - **Archivos:** `src/features/pueblo/VistaPueblo.tsx`, `src/features/biblioteca/VistaBiblioteca.tsx`, `src/ui/tema.css`
  - **Detalle:** Comprobar ratio mínimo `4.5:1` en textos normales y `3:1` en elementos UI/bordes tanto en modo claro como oscuro sobre `pueblo_principal.webp` y los 3 fondos de la Biblioteca (ajustando opacidad de `bg-superficie/85` o sombreado suave si alguna zona de la imagen compromete legibilidad).
- [ ] **`T-17.2` — Auditar gestión de foco y teclado en `<dialog>` nativos y vistas inmersivas**
  - **Archivos:** `src/ui/componentes/DialogoModal.tsx`, `src/features/biblioteca/ModalCatalogoLibros.tsx`, `src/features/personajes/ModalDetallePersonaje.tsx`
  - **Detalle:** Verificar cierre por clic en backdrop (opcional y seguro sin perder formularios con cambios), retorno de foco al disparador al cerrar, orden lógico de tabulación en hotspots panorámicos y anuncios `aria-live` sin solapamiento.
- [ ] **`T-17.3` — Unificar estados vacíos, de carga y de error en todas las vistas**
  - **Archivos:** `src/features/*`
  - **Detalle:** Asegurar que las 6 vistas manejen consistentemente carga inicial, listas vacías con CTA claro y errores de IndexedDB con lenguaje claro en español.

---

## Bloque 2 — Tareas Condicionadas a la Auditoría con el Cliente (`T-18`..`T-22`)

> Cada tarea de este bloque declara explícitamente qué definición de [docs/Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md) debe cerrarse antes de pasar a código.

---

### `T-18` — Propuesta, validación e implementación de «Modo rápido»

- **Bloqueada por:** **`OPEN-07`** *(parcialmente resuelta: el cliente pidió explicación de cómo nos imaginamos el modo rápido)*
- **Referencia:** [Auditoria_Dudas_Cliente.md — OPEN-07](../docs/Auditoria_Dudas_Cliente.md#L19-L24), `RNF-02`, `SRC-01 [P51]`

#### Subtareas

- [ ] **`T-18.1` — Preparar propuesta concreta de UX para enviar al cliente**
  - **Entregable:** Propuesta breve con 2–3 opciones concretas (ej.: botón *«Modo rápido»* en la bienvenida diaria que salta el diálogo de la Guía y muestra un alta rápida de 1–3 objetivos en 15 segundos + botones rápidos en Biblioteca tipo *«+15 min / +30 min de lectura»* sin abrir el formulario largo).
- [ ] **`T-18.2` — Registrar decisión final en `docs/Auditoria_Dudas_Cliente.md`**
  - **Detalle:** Marcar `OPEN-07` como `[x]` resuelta con la fecha y alcance aprobado.
- [ ] **`T-18.3` — Implementar el alcance aprobado**
  - **Archivos previstos:** `src/features/pueblo/VistaPueblo.tsx`, `src/features/misiones/VistaMisiones.tsx`, `src/features/biblioteca/ModalCatalogoLibros.tsx` (si incluye atajos de lectura).
- [ ] **`T-18.4` — Verificar flujo sin fricción (`RNF-02`)**
  - **Criterio de aceptación:** Un usuario con poco tiempo puede planificar o registrar su actividad en 2–3 clics manteniendo intacta la regla de primera sesión única diaria.

---

### `T-19` — Calibración definitiva de progresión, balance, cupo de acompañantes (1–5) y racha flexible

- **Bloqueada por:** **`OPEN-08`**, **`OPEN-09`**, **`OPEN-10`**, **`OPEN-23`** y cierre fino de **`OPEN-20`** *(avance actual en `OPEN-20`: el cliente indicó que lo ideal sería **entre 1 y 5 acompañantes activos**)*
- **Referencia:** [Auditoria_Dudas_Cliente.md](../docs/Auditoria_Dudas_Cliente.md#L38-L55), [Auditoria_Dudas_Cliente.md — OPEN-23](../docs/Auditoria_Dudas_Cliente.md), `src/content/balance.json`

#### Subtareas

- [ ] **`T-19.1` — Cerrar con el cliente las reglas finales de progresión y actualizar la Auditoría**
  - **Puntos a confirmar:**
    1. Umbrales definitivos de Biblioteca (`danada` → `parcial` → `recuperada`) (`OPEN-08`).
    2. Utilidad concreta del **nivel de experiencia (XP)** de aventureros (atributos, bonificación en expediciones, desbloqueo de zonas o solo progresión cosmética/narrativa) (`OPEN-09`).
    3. Umbral mínimo y proporcionalidad exacta en expediciones interrumpidas (`OPEN-09`).
    4. Número exacto dentro del rango **1–5** (`OPEN-20`) y aclaración de si aplica a: (a) equipo/party activo en el Pueblo, (b) participantes simultáneos por expedición, o (c) ambos.
    5. Regla definitiva de **racha flexible** y tope diario saludable (`OPEN-10`).
    6. Reglas definitivas de **asignación de experiencia (XP) al completar misiones** —criterios, destinatarios y convivencia con expediciones vinculadas (`?misionId=`)— (`OPEN-23`).
- [ ] **`T-19.2` — Actualizar `src/content/balance.json` y lógica pura en `src/domain/`**
  - **Archivos previstos:** `src/content/balance.json`, `src/domain/recompensas.ts`, `src/domain/progresion.ts`, `src/domain/biblioteca.ts`, `src/domain/rachas.ts` y sus respectivos `*.test.ts`.
- [ ] **`T-19.3` — Soportar selección de acompañantes activos (1–5) si se distingue de la lista total de personajes**
  - **Archivos previstos:** `src/domain/tipos.ts`, `src/db/baseDatos.ts` (v3 si agrega `acompanantesActivosIds` en `estadoJugador`), `src/db/operaciones.ts`, `src/features/personajes/VistaAventureros.tsx`, `src/features/pueblo/VistaPueblo.tsx` (adaptar grid de la barra inferior de 1 a 5 ítems con scroll/grid responsivo), `docs/Esquema_BD_Dbdiagram.md`.
- [ ] **`T-19.4` — Reejecutar y ampliar la suite de pruebas de dominio y migración**
  - **Criterio de aceptación:** Todas las pruebas en `src/domain/*.test.ts` y `src/db/*.test.ts` reflejan exactamente las reglas confirmadas y los datos previos de usuarios existentes migran sin pérdida.

---

### `T-20` — Economía de recursos: definición e implementación del gasto de `monedas` y `materiales`

- **Bloqueada por:** **`OPEN-09`** *(pendiente definir utilidad de la economía)*
- **Referencia:** `RF-02.3`, `SRC-01 [P6]`, `[P33]`, `src/db/operaciones.ts`

#### Subtareas

- [ ] **`T-20.1` — Acordar con el cliente el primer sumidero de recursos (`monedas` y `materiales`)**
  - **Opciones a presentar:** mejoras/decoración temática para la Biblioteca, desbloqueo de vestimentas/expresiones, ítems de apoyo para expediciones o reclutamiento de nuevos acompañantes.
- [ ] **`T-20.2` — Modelar catálogo *data-driven* y tabla/registro de adquisiciones**
  - **Archivos previstos:** `[NUEVO] src/content/tienda.json` (o `mejoras.json`), `src/domain/tipos.ts`, `src/db/baseDatos.ts`, `src/db/respaldo.ts`, `docs/Esquema_BD_Dbdiagram.md`.
- [ ] **`T-20.3` — Implementar compra/canje atómico e idempotente en `operaciones.ts`**
  - **Detalle:** Validar saldo suficiente dentro de una transacción `rw`, impedir compras duplicadas de ítems únicos y registrar el historial de desbloqueo.
- [ ] **`T-20.4` — Crear UI de canje e integrarla en el Pueblo / Biblioteca / Modal de Aventurero**
  - **Criterio de aceptación:** Gastar monedas/materiales actualiza en vivo el HUD de recursos, persiste tras recarga y se incluye en la exportación/importación JSON.

---

### `T-21` — Sistema de desbloqueos y eventos narrativos por nivel afectivo (Vínculo)

- **Bloqueada por:** **`OPEN-09`** y **`DEC-05`** *(catálogo de historias/escenas a definir por el cliente)*
- **Referencia:** `RF-03.2`, `RF-03.3`, `SRC-01 [P37]`–`[P38]`

#### Subtareas

- [ ] **`T-21.1` — Definir formato *data-driven* de hitos de vínculo**
  - **Archivos previstos:** `[NUEVO] src/content/desbloqueos.json`, `[NUEVO] src/domain/desbloqueos.ts`, `[NUEVO] src/domain/desbloqueos.test.ts`
  - **Detalle:** Estructura declarativa por `personajeId` y `nivelVinculoRequerido` soportando tipos de recompensa (`historia`, `dialogo_especial`, `expresion`, `ilustracion`, `vestimenta`) con texto/asset referenciado.
- [ ] **`T-21.2` — Integrar detección de nuevos desbloqueos con `estadoJugador.eventosVistosIds`**
  - **Archivos previstos:** `src/features/pueblo/VistaPueblo.tsx`, `src/db/operaciones.ts`
  - **Detalle:** Garantizar que un nuevo desbloqueo se anuncie una sola vez en notificaciones (`OPEN-07`) y permanezca accesible para releerlo cuando el usuario quiera.
- [ ] **`T-21.3` — Mostrar sección de «Recuerdos y desbloqueos» dentro de `ModalDetallePersonaje` (`T-02`)**
  - **Archivos previstos:** `src/features/personajes/ModalDetallePersonaje.tsx`
  - **Detalle:** Mostrar hitos desbloqueados (reproducibles en `CajaDialogo` para diálogos cortos o lanzando `reproducirCinematica(id)` del motor `T-27` para escenas/cinemáticas completas de 1–5 min) y el próximo hito bloqueado con su requisito de nivel afectivo.

---

### `T-22` — Integración de dirección artística final, animaciones (`OPEN-06`), guiones y capa de audio

- **Bloqueada por:** **`OPEN-06`**, validación de demo en **`OPEN-21`** y entregas de contenido del cliente bajo **`DEC-05`**
- **Referencia:** `RNF-04`, `DEP-01`, [Auditoria_Dudas_Cliente.md — OPEN-06](../docs/Auditoria_Dudas_Cliente.md#L15-L17), [Auditoria_Dudas_Cliente.md — OPEN-21](../docs/Auditoria_Dudas_Cliente.md#L25-L30)

#### Subtareas

- [ ] **`T-22.1` — Cerrar `OPEN-06` y `OPEN-21` tras mostrar la cinemática demo (`T-27`)**
  - **Detalle:** Con el feedback del cliente sobre la demo de `T-27`, confirmar el ritmo/duración de las pocas cinemáticas (1–5 min) y definir si las animaciones quedan en estilo novela visual con `motion/react` o incorporan Rive/Live2D (encapsulándolo en `ContenedorPersonaje` y `ReproductorCinematica` sin tocar la capa de negocio).
- [ ] **`T-22.2` — Incorporar sprites por expresión y fondos adicionales**
  - **Archivos previstos:** `public/assets/personajes/*_<expresion>.webp`, `public/assets/fondos/expedicion_*.webp` (y variantes horarias opcionales), `src/content/personajes.json`, `src/content/edificios.json`.
- [ ] **`T-22.3` — Cargar nombres, biografías, guiones y cinemáticas definitivas**
  - **Archivos previstos:** `src/content/personajes.json`, `src/content/dialogos.json`, `src/content/cinematicas.json` (+ sincronización segura con registros ya existentes en IndexedDB para actualizar nombres provisionales sin perder XP ni vínculo).
- [ ] **`T-22.4` — Aplicar paleta anime, tipografía e iconografía final en `src/ui/tema.css`**
  - **Archivos previstos:** `src/ui/tema.css`, `index.html`, componentes de íconos temáticos.
- [ ] **`T-22.5` — Integrar capa opcional de audio en `public/assets/audio/`**
  - **Archivos previstos:** `[NUEVO] src/ui/audio/gestorAudio.ts`, `public/assets/audio/*`
  - **Detalle:** Reproducir SFX cortos (misión completada, fin de expedición, subida de nivel, restauración) respetando la preferencia `sonidoActivo` (`T-13.2`), con botón de silencio visible y sin bloquear si el navegador restringe autoplay.

---

## Bloque 3 — Horizonte Post-MVP: Fase 2 y Fase 3 (`T-23`..`T-26`)

> Tareas explícitamente diferidas tras validar el MVP web local-first. Mantienen alineación con [docs/Analisis_Proyecto_Focus_RPG.md](../docs/Analisis_Proyecto_Focus_RPG.md) y [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md).

---

### `T-23` — Empaquetado nativo móvil/escritorio (Capacitor / Tauri) y notificaciones locales del SO

- **Referencia:** [TASKS.md — T-23](./TASKS.md#5-bloque-3--horizonte-post-mvp-fase-2-y-fase-3--diferidas) · `DEC-02`, `OPEN-01`..`03`, `OPEN-19`, `RNF-03`, `DEP-02`

#### Subtareas

- [ ] **`T-23.1` — Abstraer el adaptador de notificaciones y ciclo de vida del dispositivo**
  - **Detalle:** Separar la interfaz de programación/cancelación de notificaciones locales en `src/platform/notificaciones.ts` (implementación Web por defecto; implementación nativa en Capacitor/Tauri).
- [ ] **`T-23.2` — Configurar empaquetado con Capacitor (Android/iOS) y/o Tauri (Desktop)**
  - **Detalle:** Incorporar `@capacitor/local-notifications` para programar la alarma nativa exacta al iniciar una expedición y cancelarla si se interrumpe, garantizando funcionamiento confiable con pantalla bloqueada.
- [ ] **`T-23.3` — Estudio de factibilidad para detección de aplicaciones distractoras (`OPEN-03` / `OPEN-19`)**
  - **Detalle:** Evaluar permisos del SO (Android `UsageStatsManager` / `AccessibilityService`, restricciones de iOS Family Controls / Screen Time) y definir alcance ético/técnico antes de comprometer desarrollo.

---

### `T-24` — Expansión modular de edificios del Pueblo y personalización de espacios

- **Referencia:** [TASKS.md — T-24](./TASKS.md#5-bloque-3--horizonte-post-mvp-fase-2-y-fase-3--diferidas) · `SRC-01 [P43]`, `[P53]`, `RF-04`

#### Subtareas

- [ ] **`T-24.1` — Generalizar `Edificio['tipo']` y el motor de restauración**
  - **Detalle:** Extender `src/domain/tipos.ts`, `src/content/edificios.json` y `src/domain/biblioteca.ts` hacia un motor genérico de edificios restaurables con encargado, métricas propias y estados visuales configurables.
- [ ] **`T-24.2` — Implementar plantilla de edificio inmersivo reutilizando la arquitectura de `T-01`**
  - **Detalle:** Extraer un contenedor base de *Escena de Edificio Inmersiva* compartido entre Biblioteca y los nuevos espacios (Taller creativo, Academia, Salón de videojuegos).
- [ ] **`T-24.3` — Añadir hotspots dinámicos en `VistaPueblo` y nuevas tablas/stores en Dexie + DBML**
  - **Detalle:** Actualizar `BaseDatosFocus` con migración versionada, `respaldo.ts` y [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md).

---

### `T-25` — Cuentas de usuario, sincronización en nube multi-dispositivo y migración SQL

- **Referencia:** [TASKS.md — T-25](./TASKS.md#5-bloque-3--horizonte-post-mvp-fase-2-y-fase-3--diferidas) · `DEC-06`, `OPEN-02`, [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md) (§1.4)

#### Subtareas

- [ ] **`T-25.1` — Diseñar esquema PostgreSQL/Supabase a partir del DBML canónico**
  - **Detalle:** Aplicar las recomendaciones de [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md#L59-L65): agregar tabla `usuarios`, columna `usuario_id` con políticas RLS, tabla normalizada `eventos_vistos` y almacenamiento de portadas en *object storage*.
- [ ] **`T-25.2` — Implementar capa de sincronización *local-first* híbrida**
  - **Detalle:** Mantener operación 100% offline sobre IndexedDB con cola de sincronización, timestamps `actualizadoEn` y resolución determinista de conflictos al conectarse desde otro dispositivo.
- [ ] **`T-25.3` — Añadir autenticación opcional y migración de datos locales a cuenta**
  - **Detalle:** Permitir usar la app sin cuenta y vincular el progreso local existente al iniciar sesión sin pérdida de datos.

---

### `T-26` — Exploración futura: apartado social, catálogo ISBN, elenco ampliado e IA conversacional

- **Referencia:** [TASKS.md — T-26](./TASKS.md#5-bloque-3--horizonte-post-mvp-fase-2-y-fase-3--diferidas) · `OPEN-03`, `OPEN-11`, `OPEN-20`, `DEC-04`, `OPEN-14`, `RNF-06`, `RES-03`

#### Subtareas

- [ ] **`T-26.1` — Catálogo asistido por ISBN / biblioteca colectiva (`OPEN-11` futuro)**
  - **Detalle:** Integrar búsqueda opcional contra Open Library / Google Books manteniendo siempre la carga manual y la edición libre de páginas.
- [ ] **`T-26.2` — Elenco ampliado y sistema de reclutamiento (`OPEN-20`, `SRC-01 [P39]`)**
  - **Detalle:** Soportar más de 3 personajes en `src/content/personajes.json`, pantalla de colección/reclutamiento y configuración del equipo activo (1–5 acompañantes).
- [ ] **`T-26.3` — Apartado social (`OPEN-03` futuro)**
  - **Detalle:** Requerirá `T-25` completada; definir privacidad y alcance para amigos, aldeas visitables en solo lectura, desafíos compartidos y eventos temporales sin presión punitiva (`RN-02`).
- [ ] **`T-26.4` — Evaluación de IA conversacional sobre diario privado (`DEC-04`, `OPEN-14`, `RNF-06`)**
  - **Detalle:** Solo tras completar y estabilizar la aplicación base; exigir consentimiento explícito *opt-in* por entrada del diario, proxy seguro en backend, control de costos/cuotas y política de privacidad clara.
