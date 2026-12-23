# App Focus RPG — Aplicación de Productividad RPG

Aplicación de productividad personal ambientada en un mundo de fantasía con estética anime 2D, que conecta hábitos reales (estudiar, leer, escribir, trabajar en proyectos) con mecánicas de progresión inspiradas en los JRPG y las novelas visuales.

> **Estado del proyecto:** MVP v0.2 — Bloques 1 y 2 completados (estructura base navegable).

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

# Compilar paquete de producción
npm run build

# Previsualizar el paquete compilado localmente
npm run preview
```

---

## Estructura del repositorio

```text
app-focus-rpg/
├── agents/                        # Planes y documentación para agentes
│   └── Plan_Inicializacion_Proyecto.md
├── docs/                          # Análisis técnico, decisiones v0.2, dudas y documento conceptual
│   ├── Analisis_Proyecto_Focus_RPG.md
│   ├── Aplicacion_Productividad_RPG_Documento_Conceptual_v0.1 (1).docx
│   └── Auditoria_Dudas_Cliente.md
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
│   ├── db/                        # Persistencia local-first (IndexedDB con Dexie.js) y respaldo JSON
│   │   ├── baseDatos.ts
│   │   ├── baseDatos.test.ts
│   │   ├── respaldo.ts
│   │   └── respaldo.test.ts
│   ├── domain/                    # Tipos y reglas puras de negocio
│   │   └── tipos.ts
│   ├── features/                  # Vistas funcionales por módulo
│   │   ├── biblioteca/
│   │   │   └── VistaBiblioteca.tsx
│   │   ├── expediciones/
│   │   │   └── VistaExpedicion.tsx
│   │   ├── historial/
│   │   │   └── VistaHistorial.tsx
│   │   ├── misiones/
│   │   │   └── VistaMisiones.tsx
│   │   ├── personajes/
│   │   │   └── VistaAventureros.tsx
│   │   └── pueblo/
│   │       └── VistaPueblo.tsx
│   ├── ui/                        # Sistema visual neutro, layout adaptable y contenedores
│   │   ├── componentes/           # BarraProgreso, EncabezadoVista, Insignia, Tarjeta
│   │   ├── contenedores/          # CajaDialogo, ContenedorEscena, ContenedorPersonaje
│   │   ├── layout/                # MarcoPrincipal y configuración de navegación
│   │   └── tema.css               # Tokens visuales claro/oscuro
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
- **Plan de inicialización y funcionalidades base del MVP:** [agents/Plan_Inicializacion_Proyecto.md](./agents/Plan_Inicializacion_Proyecto.md)

---

## Próximos pasos

Continuar con los **Bloques 3 y 4** de [agents/Plan_Inicializacion_Proyecto.md](./agents/Plan_Inicializacion_Proyecto.md):

1. **Bloque 3 — Funcionalidades objetivas básicas:** implementar la lógica pura en `src/domain/` (`recompensas.ts`, `progresion.ts`, `biblioteca.ts`, `rachas.ts`) con sus pruebas unitarias en Vitest, y completar las operaciones de `Misiones`, `Expediciones` (temporizador por reloj real e interrupciones), `Personajes`, `Biblioteca` y `Historial` junto con exportar/importar respaldo JSON.
2. **Bloque 4 — UI estructural en español:** completar los componentes interactivos de productividad (`TarjetaMision`, `AnilloTemporizador`, `IndicadorRecurso`, `AvisoFlotante`) y la integración visual con `ContenedorEscena`, `ContenedorPersonaje` y `CajaDialogo` listos para recibir el arte definitivo del cliente.
