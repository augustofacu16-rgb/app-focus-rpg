# Plan de Implementación — App Focus RPG (Estructura Base y Funcionalidades Objetivas del MVP)

## Estado de Avance

*Última actualización: 2026-12-23*

| Bloque | Estado | Fecha |
| :--- | :--- | :--- |
| Bloque 1 — Actualización de Documentación | ✅ Completado | 2026-12-23 |
| Bloque 2 — Estructura Objetiva del Proyecto | ✅ Completado | 2026-12-23 |
| Bloque 3 — Funcionalidades Objetivas Básicas | ✅ Completado | 2026-12-23 |
| Bloque 4 — Cuestiones Gráficas Independientes del Arte | ✅ Completado | 2026-12-23 |

**Verificación de cierre:**
- *Bloques 1, 2 y 3 (cierre integral de Ola 3):* `npm run typecheck` OK, `npm test` 9/9 archivos (44/44 tests, 526 ms), `npm run lint` 0/0 (45 archivos / 116 reglas), `npm run build` OK (422 ms; nota informativa Vite: chunk `index-Cp5wxZWd.js` 575.04 kB > 500 kB), `npm run dev` → HTTP 200.
- *Bloque 4 (UI estructural):* `npm run typecheck` (`tsc -b`) OK (exit 0), `npm test` 12/12 archivos (53/53 tests, 981 ms), `npm run lint` 0 errores / 0 advertencias (55 archivos / 116 reglas), `npm run build` OK (exit 0, 535 ms; nota informativa Vite: chunk `index-DJGsQ30Q.js` 612.56 kB > 500 kB).
- **Documentación del esquema relacional y DBML:** [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md)

**Ajustes respecto del plan original:**
- Framer Motion se instaló como paquete `motion` (`motion/react`).
- Se agregó `src/features/pueblo/` para la vista Pueblo/Resumen y `src/features/errores/VistaNoEncontrada.tsx`.
- Se agregó `src/content/dialogos.json`.
- `src/domain/` ya contiene `tipos.ts`, `fechas.ts`, `recompensas.ts`, `progresion.ts`, `biblioteca.ts` y `rachas.ts` junto con sus pruebas unitarias en Vitest.
- `BaseDatosFocus` evolucionó a **v2** incorporando la tabla `estadoJugador` (`OPEN-07`: `ultimaBienvenidaFecha`, `eventosVistosIds`) y se centralizó la lógica transaccional/idempotente en `src/db/operaciones.ts` (con pruebas en `src/db/*.test.ts` usando `fake-indexeddb`).
- **UI estructural del Bloque 4 implementada** (ver [agents/Plan_Bloque4_UI_Estructural.md](./Plan_Bloque4_UI_Estructural.md)):
  - `src/ui/componentes/`: `IndicadorRecurso.tsx`, `AnilloTemporizador.tsx` + `anilloTemporizador.ts` (+ `.test.ts`), `TarjetaMision.tsx`, `AvisoFlotante.tsx` + `sistemaAvisos.ts` (+ `.test.ts`), `DialogoModal.tsx` (`<dialog>` nativo), además de `BarraProgreso.tsx`, `EncabezadoVista.tsx`, `Insignia.tsx` y `Tarjeta.tsx`.
  - `src/ui/contenedores/`: `resolucionAssets.ts` (+ `.test.ts`), `ContenedorEscena.tsx` (con `etapa` y `zonasInteractivas` 16:9), `ContenedorPersonaje.tsx` (con `expresion` y fallback progresivo) y `CajaDialogo.tsx` (retrocompatible y con modo secuencial `lineas`).
  - `src/ui/layout/MarcoPrincipal.tsx`: indicador global de expedición activa y recursos del jugador.
  - `src/ui/tema.css`: tokens semánticos claro/oscuro (`--acento-racha`, `--fondo-aviso`, `--borde-aviso`, sombras/radios) y transiciones discretas de `dialog:modal`/`dialog::backdrop`.
  - `src/App.tsx`: envuelto en `<ProveedorAvisos>` para notificaciones persistentes accesibles.
- Documentación solo en Markdown: no se generan versiones `.docx` de los `.md` (se eliminaron `analisis_proyecto_focus_rpg.docx` y `scripts/md_a_docx.py`).
- Convención de nombres de documentación: `Palabras_Capitalizadas_Con_Guion_Bajo.md` (igual que este plan).
- Navegación por hash (`#/vista`) sin router externo.
- Permanecen `public/favicon.svg` y `public/icons.svg` del template de Vite.

## Descripción del Objetivo

Actualizar la documentación del proyecto con las decisiones confirmadas, inicializar la estructura técnica objetiva sobre el stack **React + Vite + TypeScript + Tailwind CSS + Framer Motion + IndexedDB (`Dexie.js`)** (ejecutable localmente en computadora y preparada para empaquetado futuro con Capacitor/Tauri), y establecer un plan modular para implementar las **funcionalidades principales del sistema** (`RF-01` a `RF-05` de [docs/Analisis_Proyecto_Focus_RPG.md](../docs/Analisis_Proyecto_Focus_RPG.md)) desacopladas del arte, escenarios y diálogos que proveerá el cliente.

**Idioma obligatorio:** Toda la aplicación (interfaz, botones, mensajes, estados visibles, placeholders, documentación y comentarios de código) estará **íntegramente en español**.

Quedan explícitamente **postergados como "a definir"** en esta fase:
- Autenticación / pantalla de inicio de sesión.
- Guardado y sincronización en la nube.
- Chat o diálogos asistidos por IA.
- Arte definitivo, ilustraciones de escenarios, sprites de personajes y guiones narrativos.

---

## Revisión Requerida por el Usuario

> [!IMPORTANT]
> **Alcance de la primera ejecución tras tu aprobación:**
> Este plan divide el trabajo en **4 bloques progresivos**. Confirmá si al aprobarlo querés que ejecutemos:
> 1. **Bloques 1 y 2 únicamente** (actualizar `docs/` + `README.md` + inicializar el proyecto Vite con la estructura completa, modelo de datos Dexie, JSONs dirigidos por datos y UI estructural vacía/navegable), **o**
> 2. **Bloques 1 a 4 completos** (lo anterior + las 5 funcionalidades principales operativas en español con wireframes limpios y suite de pruebas unitarias en Vitest).
>
> **Decisión tomada (2026-12-23):** Bloques 1 a 4 completados (plan inicial cerrado; verificación integral final del Bloque 4 a cargo de `verificador`).

> [!NOTE]
> **Reglas de balance parametrizables (`src/content/balance.json`):**
> Dado que los umbrales exactos de XP, horas para restaurar la biblioteca y fórmula de racha flexible siguen abiertos con el cliente (`OPEN-08`..`OPEN-10`), todas las constantes numéricas vivirán en un archivo de configuración centralizado (`src/content/balance.json`) para ajustarlas luego sin tocar lógica de negocio.

---

## Arquitectura Objetivo y Separación Motor vs. Contenido

```mermaid
flowchart LR
    subgraph Contenido["Contenido Dirigido por Datos (Editable por/para el cliente)"]
        C1["balance.json (XP, umbrales, topes)"]
        C2["personajes.json (3 PJ iniciales + estadísticas)"]
        C3["edificios.json (Biblioteca + 3 estados)"]
        C4["dialogos.json (Guía / Bibliotecaria de prueba)"]
    end

    subgraph Nucleo["Núcleo Funcional (Sin dependencias de UI ni Arte)"]
        D1["src/domain/ (Reglas puras: XP, recompensas, racha, interrupción)"]
        D2["src/db/ (Dexie.js / IndexedDB + Respaldo JSON)"]
    end

    subgraph Interfaz["UI Estructural en Español (Wireframe funcional sin arte definitivo)"]
        U1["Marco principal + Navegación adaptable"]
        U2["Vistas de Productividad (Misiones, Temporizador, Biblioteca, Historial)"]
        U3["Contenedores de Escena / Personaje / Diálogo (Listos para arte futuro)"]
    end

    Contenido --> Nucleo
    Nucleo --> Interfaz
```

---

## Cambios Propuestos

### Bloque 1 — Actualización de Documentación ✅ (Completado)

Sincronizar los documentos del repositorio con las decisiones tomadas (stack elegido, idioma español, descarte temporal de IA, separación creativa cliente/desarrollo, pruebas locales en PC y exclusión temporal de inicio de sesión/nube).

#### [MODIFICAR] [docs/Analisis_Proyecto_Focus_RPG.md](../docs/Analisis_Proyecto_Focus_RPG.md)
- Agregar sección inicial **"Registro de Decisiones Confirmadas (v0.2)"** documentando:
  - Stack seleccionado: **React + Vite + TypeScript + Tailwind CSS + Framer Motion + IndexedDB (`Dexie.js`)** (pruebas locales en PC; futuro empaquetado opcional con Capacitor/Tauri).
  - Idioma: **100% español**.
  - IA conversacional: **descartada hasta completar la app base**.
  - Arte, escenarios, personajes y diálogos: **100% a cargo del cliente** → arquitectura dirigida por datos.
  - Inicio de sesión y sincronización en nube: **postergados / a definir**.
- ~~Regenerar la versión `.docx`~~ — **Descartado (2026-12-23):** la documentación se mantiene solo en Markdown.

#### [MODIFICAR] [README.md](../README.md)
- Mantener actualizada la sección de estructura real del repositorio y agregar los comandos de ejecución local (`npm install`, `npm run dev`, `npm test`, `npm run build`) una vez inicializado Vite.

---

### Bloque 2 — Estructura Objetiva del Proyecto (Base Vite + Capas) ✅ (Completado)

Inicializar el proyecto en la raíz (`app-focus-rpg`, respetando `docs/`, `agents/` y `README.md`) con **Vite + React + TypeScript**, **Tailwind CSS**, **Framer Motion**, **Dexie.js**, **Lucide React** (iconografía neutra) y **Vitest** (pruebas unitarias).

```text
app-focus-rpg/
├── docs/                          # Documentación de análisis y documento conceptual
├── agents/                        # Planes y documentación para agentes
├── public/
│   └── assets/                    # Contenedor vacío preparado para el arte del cliente
│       ├── fondos/                # (pueblo, biblioteca_danada/parcial/recuperada)
│       ├── personajes/            # (sprites y expresiones)
│       └── audio/                 # (efectos de sonido y música futuros)
├── src/
│   ├── content/                   # Datos configurables (dirigidos por datos, en español)
│   │   ├── balance.json           # Fórmulas, XP por dificultad, umbrales de biblioteca
│   │   ├── personajes.json        # 3 personajes base (Guía/Aventureros/Bibliotecaria)
│   │   └── edificios.json         # Definición modular de edificios (Biblioteca 3 estados)
│   ├── domain/                    # Lógica de negocio PURA (100% testeable con Vitest)
│   │   ├── tipos.ts               # Entidades: Mision, Expedicion, Personaje, Libro, RegistroLectura
│   │   ├── recompensas.ts         # Cálculo de recompensas por dificultad y tiempo real (RN-04, RN-05)
│   │   ├── progresion.ts          # Subida de nivel, atributos y umbrales de vínculo
│   │   ├── biblioteca.ts          # Cálculo de estado visual de biblioteca (danada/parcial/recuperada)
│   │   └── rachas.ts              # Cálculo de racha flexible sin castigo al descanso (RN-02)
│   ├── db/                        # Persistencia local (IndexedDB)
│   │   ├── baseDatos.ts           # Esquema Dexie.js + carga inicial idempotente
│   │   └── respaldo.ts            # Exportar / importar respaldo completo en JSON
│   ├── features/                  # Módulos funcionales (uno por capacidad del sistema)
│   │   ├── misiones/              # Tablero de misiones + flujo rápido de planificación diaria
│   │   ├── expediciones/          # Selector de expedición + temporizador por reloj real + resultado
│   │   ├── personajes/            # Lista y ficha de aventureros (nivel, XP, vínculo)
│   │   ├── biblioteca/            # Gestión de libros, sesiones de lectura, notas y restauración
│   │   └── historial/             # Historial de actividades, tiempos dedicados y racha flexible
│   ├── ui/                        # Sistema visual estructural (en español, independiente del arte)
│   │   ├── layout/                # MarcoPrincipal adaptable (Barra lateral PC / Barra inferior móvil)
│   │   ├── componentes/           # Tarjeta, BarraProgreso, Insignia, VisorTemporizador, Modal, Aviso
│   │   └── contenedores/          # ContenedorEscena (16:9), ContenedorPersonaje, CajaDialogo base
│   ├── App.tsx
│   └── main.tsx
├── .gitignore                     # Node, dist, archivos locales
├── package.json
├── tsconfig.json
└── vite.config.ts
```

#### [NUEVO] `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Configuración estándar de Vite + React + TS + Tailwind CSS + Vitest (con `<html lang="es">` y título en español).

---

### Bloque 3 — Funcionalidades Objetivas Básicas del Sistema ✅ (Completado)

Cada funcionalidad implementa los requisitos trazables de `docs/Analisis_Proyecto_Focus_RPG.md` íntegramente en español y sin depender de gráficos ni diálogos finales. Modelo relacional y DBML documentados en [docs/Esquema_BD_Dbdiagram.md](../docs/Esquema_BD_Dbdiagram.md).

#### 1. Persistencia Local y Carga Inicial (`src/db/baseDatos.ts`, `src/db/operaciones.ts`, `src/db/respaldo.ts`) — `RNF-01`
- Tablas IndexedDB en Dexie (`BaseDatosFocus` v2):
  - `misiones`: `id, fecha, titulo, prioridad, dificultad, estado ('pendiente'|'completada'|'pospuesta'), creadaEn, completadaEn`
  - `expediciones`: `id, actividad, misionId?, personajesIds, duracionPlanificadaMs, iniciadaEn, finalizadaEn?, duracionRealMs, estado ('activa'|'completada'|'interrumpida'), xpGanada, monedasGanadas, materialesGanados?, puntosVinculoGanados?`
  - `personajes`: `id, nombre, rol, nivel, xp, puntosVinculo, nivelVinculo`
  - `libros`: `id, titulo, autor?, portada?, paginasTotales?, paginaActual, capituloActual?, estado ('leyendo'|'completado'), iniciadoEn, completadoEn?, notaFinal?`
  - `registrosLectura`: `id, libroId, fecha, minutos, paginasLeidas, capitulo?, reflexion?, creadoEn?`
  - `edificios`: `id, tipo ('biblioteca'), minutosTotales, librosCompletados, estadoVisual ('danada'|'parcial'|'recuperada')`
  - `recursos`: `id, monedas, materiales`
  - `estadoJugador` (v2): `id, ultimaBienvenidaFecha?, eventosVistosIds` (`OPEN-07`)
- Botón utilitario de **Exportar / Importar respaldo JSON** (`version: 1` con `estadoJugador?` retrocompatible) para no perder progreso durante las pruebas locales.

#### 2. Planificación Diaria y Tablero de Misiones (`src/features/misiones/`) — `RF-01`, `RN-02`, `RN-03`
- Flujo de alta rápida de objetivos del día seleccionando: título, **prioridad** (normal / prioridad del día) y **dificultad** (baja / media / alta).
- Vista de tablero diario con recompensa estimada visible por misión.
- Acciones permitidas **sin penalización**: completar (sin exigir temporizador), editar, posponer para mañana o eliminar.

#### 3. Motor de Expediciones y Temporizador Resiliente (`src/features/expediciones/`) — `RF-02`, `RN-04`, `RN-05`, `RNF-03`
- Selector de actividad (libre o vinculada a una misión), duración (ej. 15 / 25 / 45 / 60 min o personalizada) y 1 a N aventureros.
- **Temporizador basado en reloj real (`Date.now() - iniciadaEn`):** si se cierra la pestaña, se suspende la PC o se bloquea el dispositivo, al volver recalcula el tiempo exacto transcurrido y recupera la sesión activa desde IndexedDB.
- **Finalización completa:** acredita 100% de XP, monedas y vínculo + notificación Web opcional (`Notification API` si el usuario dio permiso).
- **Interrupción temprana (`RN-04`):** reconoce proporcionalmente el tiempo efectivamente dedicado (respetando un mínimo configurable en `balance.json`, ej. ≥ 1 min) sin descartar el esfuerzo.
- **Tope saludable (`RN-05`):** rendimientos decrecientes o límite diario parametrizable en `balance.json`.

#### 4. Progresión de Personajes y Vínculos (`src/features/personajes/`) — `RF-03`
- Carga inicial de 3 personajes base desde `src/content/personajes.json` (editables luego por el cliente).
- Curva de XP → subida de nivel automática y cálculo de nivel de vínculo al participar en expediciones o sesiones de biblioteca.

#### 5. Biblioteca y Hábito de Lectura (`src/features/biblioteca/`) — `RF-04`, `RN-06`
- Alta y edición de libros (título, páginas totales opcionales, estado en curso / finalizado).
- Registro y corrección (`[P51]`) de sesiones de lectura: páginas leídas, capítulo, minutos invertidos y reflexión opcional (privada en local).
- Cálculo automático del estado de restauración de la biblioteca:
  - `danada` → `parcial` → `recuperada` según minutos acumulados y libros completados (umbrales en `balance.json`).
- Al marcar un libro como **finalizado**: se agrega a la colección con fecha/nota y otorga bonificación especial a la biblioteca y al vínculo con la bibliotecaria (`RN-06`).

#### 6. Historial y Racha Flexible (`src/features/historial/`) — `RF-05`, `RN-02`
- Línea de tiempo filtrable de misiones completadas, expediciones (completas/parciales) y lecturas con tiempo total dedicado.
- Indicador de **racha flexible** (días activos acumulados sin reinicio punitivo al descansar).

---

### Bloque 4 — Cuestiones Gráficas Independientes del Arte (UI Estructural en Español) ✅ (Completado)

> *Especificación detallada:* [agents/Plan_Bloque4_UI_Estructural.md](./Plan_Bloque4_UI_Estructural.md). Todos los componentes y contenedores desacoplados del arte quedaron implementados e integrados en las 6 vistas (`Pueblo`, `Misiones`, `Expedición`, `Aventureros`, `Biblioteca`, `Historial`).

Definición deliberada de todo lo visual que **NO depende de escenarios, diálogos ni personajes definitivos**, para que la app sea cómoda, limpia y testeable en PC desde el primer día:

1. **Marco de Navegación Adaptable (`src/ui/layout/MarcoPrincipal.tsx`):**
   - En **PC (escritorio):** barra lateral izquierda fija con acceso directo a las 6 vistas (`Pueblo / Resumen`, `Misiones`, `Expedición`, `Aventureros`, `Biblioteca`, `Historial`) + indicador global si hay una expedición activa.
   - En **móvil (pantalla angosta):** barra de navegación inferior compacta.
2. **Sistema de Tokens Visuales Neutros (Variables CSS / Tailwind):**
   - Paleta neutra de alto contraste definida por variables CSS (`--fondo-superficie`, `--acento-principal`, `--barra-xp`, `--barra-vinculo`) para que cuando el cliente defina la estética anime final, **se re-tematice toda la app cambiando un único archivo CSS**.
3. **Componentes Funcionales de Productividad (`src/ui/componentes/`):**
   - `TarjetaMision`: estado, etiquetas de prioridad/dificultad, recompensa estimada y botones de acción rápida.
   - `AnilloTemporizador` / `BarraProgreso`: progreso animado con Framer Motion (cuenta regresiva, barras de XP, vínculo y restauración de biblioteca).
   - `IndicadorRecurso` y `AvisoFlotante`: retroalimentación inmediata al ganar XP, subir de nivel o restaurar un estado de la biblioteca.
4. **Contenedores Estructurales para Arte Futuro (`src/ui/contenedores/`):**
   - `ContenedorEscena`: recuadro con proporción fija (`16:9`) que muestra hoy un bloque técnico limpio con el estado actual (ej. *"Biblioteca — Estado: Parcialmente restaurada (2/3)"*) y mañana renderiza automáticamente la imagen desde `public/assets/fondos/` en cuanto exista el archivo.
   - `ContenedorPersonaje`: marco de ficha/avatar que hoy muestra iniciales + rol y mañana carga el sprite según expresión.
   - `CajaDialogo`: caja estructural plegable con texto de prueba en español, lista para recibir el motor de novela visual cuando el cliente entregue los guiones.

---

## Plan de Verificación

### Pruebas Automatizadas (Vitest)
Ejecución con `npm test` (`vitest run`) sobre la capa pura `src/domain/`:
- `recompensas.test.ts`: verificar recompensas diferenciadas por dificultad/prioridad, proporcionalidad ante interrupción temprana (`RN-04`) y respeto de tope diario (`RN-05`).
- `progresion.test.ts`: verificar acumulación de XP, múltiples subidas de nivel en una misma sesión y cálculo de niveles de vínculo.
- `biblioteca.test.ts`: verificar transición `danada` → `parcial` → `recuperada` y bonificación especial al completar un libro (`RN-06`).
- `rachas.test.ts`: verificar que un día de descanso no destruye el progreso acumulado (`RN-02`).

### Compilación y Verificación de Tipos
- `npx tsc --noEmit` (cero errores de TypeScript).
- `npm run build` (generación limpia del paquete de producción Vite).

### Verificación Manual (en navegador en PC)
1. Levantar `npm run dev` y verificar navegación fluida entre las 6 vistas en tamaño escritorio y vista móvil (DevTools), confirmando que toda la interfaz esté en español.
2. Crear 2 misiones, posponer una y completar otra sin temporizador → recargar página (`F5`) y comprobar persistencia en IndexedDB.
3. Iniciar una expedición de prueba (ej. 1 min), recargar o cerrar y reabrir la pestaña → verificar que el temporizador conserva el tiempo real restante y acredita XP/vínculo al finalizar (y probar *Interrumpir* para comprobar recompensa parcial).
4. Crear un libro en la Biblioteca, registrar sesiones de lectura, editar un registro previo y completar el libro → comprobar que el estado de la biblioteca avanza (`danada` → `parcial` → `recuperada`) y queda en el Historial.
5. Exportar respaldo JSON, limpiar datos y reimportarlo verificando restauración íntegra.
