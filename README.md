# App Focus RPG — Aplicación de Productividad RPG

Aplicación de productividad personal ambientada en un mundo de fantasía con estética anime 2D, que conecta hábitos reales (estudiar, leer, escribir, trabajar en proyectos) con mecánicas de progresión inspiradas en los JRPG y las novelas visuales.

> **Estado del proyecto:** MVP v0.3 — Bloques 1 a 4 completados (funcionalidades base y UI estructural en español).

---

## Principios de diseño

- **La actividad real impulsa el progreso:** el avance del pueblo, los aventureros y los vínculos ocurre mientras el usuario realiza sus tareas fuera de la pantalla.
- **Sin castigos ni culpa:** descansar, editar, posponer o eliminar tareas no penaliza el progreso acumulado; las sesiones interrumpidas reconocen el tiempo efectivamente dedicado.
- **Estética RPG 2D / Novela Visual:** escenas ilustradas navegables, diálogos con sprites y expresiones, y fichas de personajes, sin necesidad de 3D ni combate en tiempo real.
- **Arquitectura dirigida por datos (*data-driven*):** el motor de la aplicación está desacoplado del contenido creativo (ilustraciones, sprites, escenarios y guiones), permitiendo iterar el arte y los diálogos sin modificar código.

---

## Alcance del Prototipo (MVP — Fase 1)

- **Planificación diaria con la Guía:** diálogo inicial estilo novela visual (con opción de modo rápido) que transforma los objetivos del día en un tablero de misiones con prioridad y dificultad.
- **Tablero de misiones:** completar tareas con o sin temporizador, editarlas, trasladarlas o eliminarlas sin penalización.
- **Expediciones de concentración:** selección de actividad, duración y aventureros; temporizador que progresa en segundo plano o con pantalla bloqueada; pantalla de regreso con recompensas (XP, nivel, vínculo) y reconocimiento proporcional ante interrupciones.
- **El Pueblo (1 vista 2D interactiva):** acceso a edificios y personajes mediante zonas clicables.
- **La Biblioteca (hábito de lectura):** registro de libros en curso y finalizados, avance por páginas/capítulo/tiempo, reflexiones opcionales, vínculo con la bibliotecaria y restauración visual progresiva en 3 estados (*dañada*, *parcialmente restaurada* y *recuperada*).
- **Persistencia local:** conservación completa de misiones, sesiones, personajes, vínculos y diario al cerrar la aplicación.

### Fuera de alcance en esta etapa
- Conversaciones dinámicas asistidas por IA (descartadas hasta completar la aplicación base).
- Sistema gacha, monetización o funciones multijugador/sociales.
- Edificios secundarios (salón de videojuegos, taller creativo, academia) y decoración libre.

---

## Stack tecnológico objetivo

Orientado a pruebas locales rápidas en computadora, estética 2D fluida, persistencia offline y despliegue a costo \$0:

| Capa | Tecnología | Motivo |
| :--- | :--- | :--- |
| **Frontend** | **React + Vite + TypeScript** | Iteración rápida en navegador (PC y vista móvil) y excelente soporte para UI de productividad. |
| **Estilos y Game Feel 2D** | **Tailwind CSS + Framer Motion (paquete `motion`)** (+ audio Web/Howler) | Capas ilustradas, hotspots interactivos, diálogos *typewriter* y transiciones anime livianas. |
| **Persistencia (Local-First)** | **IndexedDB (`Dexie.js`)** | 100% offline, privacidad total para el diario de lectura y \$0 de servidor. |
| **Despliegue Web / PWA** | **Cloudflare Pages / Vercel** | Hosting gratuito para compartir y probar el prototipo vía enlace. |
| **Empaquetado futuro (Opcional)** | **Capacitor** (Android/iOS) / **Tauri** (Desktop) | Reutiliza la misma base de código para notificaciones locales nativas con pantalla bloqueada o app de escritorio. |

---

## Ejecución local

### Requisitos
- **Node.js** ≥ 20.19 (probado con **Node 24.14.0**)
- **npm**

### Comandos

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo (http://localhost:5173)
npm run dev

# Ejecutar pruebas unitarias (Vitest)
npm test

# Verificar tipos de TypeScript
npm run typecheck

# Ejecutar linter (oxlint)
npm run lint

# Compilar paquete de producción
npm run build

# Previsualizar el paquete compilado localmente
npm run preview
```

---

## Flujo de trabajo y control de versiones

- **Verificación local obligatoria:** al finalizar una funcionalidad o tarea, ejecutar `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` para validar los cambios.
- **Sin `git commit` ni `git push` al terminar una funcionalidad:** no está permitido realizar `git commit` ni `git push` de forma automática al concluir una funcionalidad o tarea. Los cambios deben permanecer sin confirmar en el árbol de trabajo local para revisión manual del usuario, quien decide y ejecuta los commits y pushes (salvo indicación explícita suya).

---

## Estructura del repositorio

```text
app-focus-rpg/
├── agents/                        # Planes, tareas pendientes y documentación para agentes
│   ├── Plan_Bloque3_Dominio_Features.md
│   ├── Plan_Bloque4_UI_Estructural.md
│   ├── Plan_Implementacion_Tasks.md
│   ├── Plan_Inicializacion_Proyecto.md
│   └── TASKS.md
├── docs/                          # Análisis técnico, decisiones v0.2, dudas, esquema BD y conceptual
│   ├── Analisis_Proyecto_Focus_RPG.md
│   ├── Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx
│   ├── Auditoria_Dudas_Cliente.md
│   └── Esquema_BD_Dbdiagram.md
├── public/                        # Recursos estáticos y contenedor para arte futuro del cliente
│   ├── assets/
│   │   ├── audio/                 # Efectos de sonido y música futuros
│   │   ├── fondos/                # Escenarios (pueblo y estados de la biblioteca)
│   │   └── personajes/            # Sprites y expresiones
│   ├── favicon.svg
│   └── icons.svg
├── src/                           # Código fuente de la aplicación (en español)
│   ├── content/                   # Datos configurables dirigidos por datos (JSON)
│   │   ├── balance.json
│   │   ├── dialogos.json
│   │   ├── edificios.json
│   │   └── personajes.json
│   ├── db/                        # Persistencia local-first (IndexedDB con Dexie.js v2) y respaldo JSON
│   │   ├── baseDatos.ts
│   │   ├── baseDatos.test.ts
│   │   ├── operaciones.ts
│   │   ├── operaciones.test.ts
│   │   ├── respaldo.ts
│   │   └── respaldo.test.ts
│   ├── domain/                    # Tipos y reglas puras de negocio (+ pruebas unitarias)
│   │   ├── biblioteca.ts
│   │   ├── biblioteca.test.ts
│   │   ├── fechas.ts
│   │   ├── fechas.test.ts
│   │   ├── progresion.ts
│   │   ├── progresion.test.ts
│   │   ├── rachas.ts
│   │   ├── rachas.test.ts
│   │   ├── recompensas.ts
│   │   ├── recompensas.test.ts
│   │   └── tipos.ts
│   ├── features/                  # Vistas funcionales por módulo
│   │   ├── biblioteca/
│   │   │   ├── DialogosBiblioteca.tsx
│   │   │   ├── SelectorPortada.tsx
│   │   │   ├── TarjetaLibro.tsx
│   │   │   ├── VistaBiblioteca.tsx
│   │   │   └── portadas.ts
│   │   ├── errores/
│   │   │   └── VistaNoEncontrada.tsx
│   │   ├── expediciones/
│   │   │   ├── VistaExpedicion.tsx
│   │   │   └── relojExpedicion.ts
│   │   ├── historial/
│   │   │   ├── VistaHistorial.tsx
│   │   │   └── eventosHistorial.ts
│   │   ├── misiones/
│   │   │   └── VistaMisiones.tsx
│   │   ├── personajes/
│   │   │   └── VistaAventureros.tsx
│   │   └── pueblo/
│   │       └── VistaPueblo.tsx
│   ├── ui/                        # Sistema visual neutro, layout adaptable y contenedores
│   │   ├── componentes/
│   │   │   ├── AnilloTemporizador.tsx
│   │   │   ├── AvisoFlotante.tsx
│   │   │   ├── BarraProgreso.tsx
│   │   │   ├── DialogoModal.tsx
│   │   │   ├── EncabezadoVista.tsx
│   │   │   ├── IndicadorRecurso.tsx
│   │   │   ├── Insignia.tsx
│   │   │   ├── Tarjeta.tsx
│   │   │   ├── TarjetaMision.tsx
│   │   │   ├── anilloTemporizador.ts
│   │   │   ├── anilloTemporizador.test.ts
│   │   │   ├── sistemaAvisos.ts
│   │   │   └── sistemaAvisos.test.ts
│   │   ├── contenedores/
│   │   │   ├── CajaDialogo.tsx
│   │   │   ├── ContenedorEscena.tsx
│   │   │   ├── ContenedorPersonaje.tsx
│   │   │   ├── resolucionAssets.ts
│   │   │   └── resolucionAssets.test.ts
│   │   ├── layout/
│   │   │   ├── MarcoPrincipal.tsx
│   │   │   ├── navegacion.ts
│   │   │   └── navegacion.test.ts
│   │   └── tema.css               # Tokens visuales claro/oscuro, avisos y transiciones de dialog
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── .gitignore
├── .oxlintrc.json
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
└── README.md
```

---

## Documentación del proyecto

- **Documento conceptual original:** [docs/Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx](./docs/Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1%20(1).docx)
- **Análisis de factibilidad, proceso, requisitos y stacks:** [docs/Analisis_Proyecto_Focus_RPG.md](./docs/Analisis_Proyecto_Focus_RPG.md)
- **Auditoría de dudas para el cliente:** [docs/Auditoria_Dudas_Cliente.md](./docs/Auditoria_Dudas_Cliente.md)
- **Esquema de base de datos y DBML (`dbdiagram.io`):** [docs/Esquema_BD_Dbdiagram.md](./docs/Esquema_BD_Dbdiagram.md)
- **Plan de inicialización y funcionalidades base del MVP:** [agents/Plan_Inicializacion_Proyecto.md](./agents/Plan_Inicializacion_Proyecto.md)
- **Inventario global de tareas pendientes:** [agents/TASKS.md](./agents/TASKS.md)
- **Plan detallado de implementación por subtareas:** [agents/Plan_Implementacion_Tasks.md](./agents/Plan_Implementacion_Tasks.md)

---

## Repositorio de Contenido y Arte en Google Drive (`AppFocusRPG`)

Además del repositorio de código, el proyecto cuenta con una carpeta compartida en Google Drive (**[`AppFocusRPG`](https://drive.google.com/drive/folders/1krVIvNIVVhdsDbjrKh4HMbDLKP2iVmkB)**) que funciona como **fuente de verdad creativa y de diseño del cliente** (`DEC-05`), desacoplada del código fuente.

### Estructura y contenido por apartado

| Carpeta | Contenido actual | Para qué sirve a futuro |
| :--- | :--- | :--- |
| **`00) GUIA/`** | `Guia de Carga`, `Indice General Master` | Reglas de carga, nomenclatura y mapa maestro para que cliente y equipo mantengan ordenado el material antes de integrarlo al repo. |
| **`01) CONCEPTO Y DISEÑO/`** | `Economia y Progresion/Progresion y Economia`, `Reglas y Balance/Stats y Balance`, `Vision y Caracteristicas/Caracteristicas Core` | Fuente para calibrar `src/content/balance.json`, fórmulas de XP/economía (`OPEN-08`, `OPEN-09`, `OPEN-25`), stats de combate (`HP`, `ATK`, `DEF`, `SPD`, `Crit%`) y reglas core. |
| **`02) PERSONAJES/`** | `PLANTILLA PERSONAJE/` (`Ficha_NombrePersonaje`, `Dialogos_NombrePersonaje`, `Interacciones_NombrePersonaje`, `Imagenes/Finales/`, `Imagenes/Referencias/`) | Estandariza el alta de futuros aventureros y NPCs (`T-26`, `T-31`): datos para `src/content/personajes.json`, diálogos y sprites finales para `public/assets/personajes/`. |
| **`03) MUNDO Y NIVELES/`** | `Mapa General/`, `PLANTILLA NIVEL/`, y 6 zonas creadas (`01_Pueblo`, `02_Espacio_Etereo`, `03_Biblioteca`, `04_Campo_Entrenamiento`, `05_Bosque`, `05_Desierto`) con diseño, eventos/diálogos y fondos `.webp` finales | Provee los escenarios definitivos (`public/assets/fondos/`), el diseño de zonas de expedición/campaña (`T-34`) y la evolución visual de edificios (`edificios.json`). |
| **`04) DIALOGOS Y NARRATIVA/`** | `Eventos Generales/Textos Sistema y Tutorial`, `Glosario y Tono`, `Historia Principal/` | Centraliza guiones, tono narrativo, textos de sistema/tutorial y cinemáticas para volcar en `src/content/dialogos.json` y `cinematicas.json` (`T-21`, `T-22`). |
| **`05) ASSETS GENERALES/`** | `Audio y Música/`, `Referencias Visuales/`, `UI e Iconos/` | Contenedor de música ambiental (pueblo/biblioteca), efectos de sonido (`public/assets/audio/`), íconos y referencias de interfaz (`T-22`). |
| **`OTROS/`** | `Informe_Revision_Pre-MVP_v0.4.docx`, `MuestraApp_Demo_PreMVP_v0.4.mp4` | Canal de intercambio de **demos grabadas** y **informes de devolución/auditoría** con comentarios entre cliente y desarrollo. |

### Uso operativo del Drive en futuras iteraciones
1. **Sincronización *data-driven*:** cada vez que el cliente finaliza un fondo `.webp`, sprite, diálogo o tabla de balance en el Drive, se traduce directamente a `public/assets/` y `src/content/*.json` sin reescribir la arquitectura del motor.
2. **Escalado ordenado de contenido:** para sumar nuevos personajes o niveles de campaña/expedición se reutilizan `PLANTILLA PERSONAJE` y `PLANTILLA NIVEL`, asegurando que no falten campos ni archivos requeridos por la app.
3. **Cierre de dudas abiertas (`OPEN-XX`):** los documentos de `01) CONCEPTO Y DISEÑO/` y las entregas en `OTROS/` sirven para validar y cerrar decisiones pendientes antes de implementar cada bloque en código.

---

## Próximos pasos

Los **Bloques 1 a 4** de [agents/Plan_Inicializacion_Proyecto.md](./agents/Plan_Inicializacion_Proyecto.md) y la **Ola A/B** están completados. El foco actual está en la **Ola 0 (Pre-MVP v0.4)** documentada en [agents/TASKS.md](./agents/TASKS.md):

1. **Cierre de ciclo jugable (`T-31` a `T-37`):** separar ciudadanos y aventureros + 2 aventureros provisionales, completar el flujo de concentración (etiquetas, temporizador `+/-` 5 min, bloqueo de navegación y resultados reales), implementar el primer combate automático y mapa de campaña, ajustar Biblioteca/Misiones/Historial y pulir cinemáticas.
2. **Definiciones abiertas con el cliente:** resolver los puntos `OPEN-24`..`OPEN-28` en [docs/Auditoria_Dudas_Cliente.md](./docs/Auditoria_Dudas_Cliente.md) y mantener sincronizados los entregables creativos desde el Drive `AppFocusRPG`.
