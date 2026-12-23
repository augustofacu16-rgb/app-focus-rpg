# App Focus RPG — Aplicación de Productividad RPG

Aplicación de productividad personal ambientada en un mundo de fantasía con estética anime 2D, que conecta hábitos reales (estudiar, leer, escribir, trabajar en proyectos) con mecánicas de progresión inspiradas en los JRPG y las novelas visuales.

> **Estado del proyecto:** En fase de diseño y definición de prototipo (MVP v0.1).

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
| **Estilos y Game Feel 2D** | **Tailwind CSS + Framer Motion** (+ audio Web/Howler) | Capas ilustradas, hotspots interactivos, diálogos *typewriter* y transiciones anime livianas. |
| **Persistencia (Local-First)** | **IndexedDB (`Dexie.js`)** | 100% offline, privacidad total para el diario de lectura y \$0 de servidor. |
| **Despliegue Web / PWA** | **Cloudflare Pages / Vercel** | Hosting gratuito para compartir y probar el prototipo vía enlace. |
| **Empaquetado futuro (Opcional)** | **Capacitor** (Android/iOS) / **Tauri** (Desktop) | Reutiliza la misma base de código para notificaciones locales nativas con pantalla bloqueada o app de escritorio. |

---

## Estructura del repositorio

```text
app-focus-rpg/
├── agents/
│   └── Plan_Inicializacion_Proyecto.md    # Plan técnico y funcional del MVP (íntegramente en español)
├── docs/
│   ├── Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx
│   ├── analisis_proyecto_focus_rpg.md     # Diagnóstico, prefactibilidad, proceso, requisitos y stacks
│   └── analisis_proyecto_focus_rpg.docx   # Versión Word del análisis técnico
└── README.md
```

*(Las carpetas `src/` y `public/assets/` se incorporarán al ejecutar el plan de inicialización de Vite).*

---

## Documentación del proyecto

- **Documento conceptual original:** [docs/Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx](./docs/Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1%20(1).docx)
- **Análisis de factibilidad, proceso, requisitos y stacks:** [docs/analisis_proyecto_focus_rpg.md](./docs/analisis_proyecto_focus_rpg.md) ([versión .docx](./docs/analisis_proyecto_focus_rpg.docx))
- **Plan de inicialización y funcionalidades base del MVP:** [agents/Plan_Inicializacion_Proyecto.md](./agents/Plan_Inicializacion_Proyecto.md)

---

## Próximos pasos

Seguir las fases definidas en [agents/Plan_Inicializacion_Proyecto.md](./agents/Plan_Inicializacion_Proyecto.md):

1. Actualizar `docs/` con el registro de decisiones confirmadas (v0.2).
2. Inicializar la estructura base (`Vite + React + TypeScript + Tailwind + Framer Motion + Dexie + Vitest`) en español.
3. Implementar los módulos funcionales básicos (`Misiones`, `Expediciones`, `Personajes`, `Biblioteca`, `Historial`) con UI estructural desacoplada del arte final.
