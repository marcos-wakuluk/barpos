# BarPOS — UX y Design System

## 1. Dos aplicaciones, un binario

|                 | **Modo Barra** (cajero)                    | **Modo Admin** (dueño)          |
| --------------- | ------------------------------------------ | ------------------------------- |
| Densidad        | Mínima. 12–30 elementos en pantalla        | Alta. Tablas, filtros, gráficos |
| Target táctil   | ≥ 96 px                                    | ≥ 44 px (se usa con mouse)      |
| Tipografía base | 20–28 px                                   | 14–16 px                        |
| Navegación      | Sin jerarquía. Todo a un toque             | Sidebar convencional            |
| Color           | Saturado, funcional                        | Neutro                          |
| Modales         | **Prohibidos** salvo elevación de permisos | Permitidos                      |

No se comparten componentes entre modos más allá del token de diseño. Intentar unificarlos
degrada ambos.

## 2. Principios de la pantalla de venta

1. **Un toque = una acción completa.** Si algo requiere dos toques, se rediseña.
2. **Sin confirmaciones. Con undo.** Confirmar cuesta tiempo en el 100% de los casos para
   proteger del 0,5% de errores. El undo cuesta tiempo sólo cuando hubo error.
3. **El color es información, no decoración.** Cada categoría tiene su color y se mantiene
   idéntico en la tira superior, en los botones y en el ticket. El cajero aprende por color
   antes que por texto — y a las 3 AM lee el color, no lee el texto.
4. **Feedback en menos de un frame.** La animación del botón arranca en el `pointerdown`, no
   al recibir la respuesta del IPC. La percepción de velocidad se construye en el renderer.
5. **Nada crítico en las esquinas.** El pulgar no llega y el marco de la pantalla molesta.
6. **Estado siempre visible.** Caja abierta, usuario, impresora y licencia: cuatro
   indicadores permanentes en la barra superior. Sin abrir nada.

## 3. Layout del POS (1920×1080)

```
┌──────────────────────────────────────────────────────────────────────┐
│ ● Caja #12  · Nico  · 🖨 OK · 23:47          TOTAL TURNO $ 482.500   │ 64 px
├──────────────────────────────────────────────────────────────────────┤
│  TODOS │ TRAGOS │ CERVEZAS │ SHOTS │ GASEOSAS │ PROMOS               │ 88 px
├────────────────────────────────────────────────┬─────────────────────┤
│  ┌──────────┐ ┌──────────┐ ┌──────────┐        │  TICKET             │
│  │  FERNET  │ │   SKYY   │ │   GIN    │        │  ─────────────      │
│  │  $6.500  │ │  $7.000  │ │  $7.500  │        │  2× FERNET  13.000  │
│  └──────────┘ └──────────┘ └──────────┘        │  1× COCA     3.000  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐        │                     │
│  │ CAMPARI  │ │   COCA   │ │  SPRITE  │        │  ─────────────      │
│  │  $7.000  │ │  $3.000  │ │  $3.000  │        │  TOTAL   $ 16.000   │
│  └──────────┘ └──────────┘ └──────────┘        │                     │
│                                                 │  ┌───────────────┐ │
│         (grilla virtualizada, scroll vertical)  │  │    COBRAR     │ │
│                                                 │  └───────────────┘ │
└────────────────────────────────────────────────┴─────────────────────┘
   Botón: 220×160 px mínimo · gap 12 px             Panel: 380 px
```

En modo un-toque el panel derecho se reemplaza por el historial de las últimas ventas con
undo, y la grilla usa todo el ancho.

## 4. Tokens

```ts
// Superficies — grises fríos, no negro puro (el negro puro brilla en OLED)
bg.base    #0B0E14   bg.raised  #151A23   bg.overlay #1E2530
border     #2A3340   text.hi    #F2F5FA   text.lo    #97A3B6

// Semánticos
success #22C55E   warning #F59E0B   danger #EF4444   info #3B82F6

// Categorías — paleta de 12 colores distinguibles, con contraste ≥ 4.5:1
// y verificada para deuteranopía/protanopía (un cajero de cada 12 es daltónico)
```

**Tipografía:** Inter Variable, embebida (no se depende de fuentes del sistema ni de red).
Los importes usan `font-variant-numeric: tabular-nums` — sin eso, los números bailan al
actualizarse y se lee peor.

**Espaciado:** escala de 4 px. **Radios:** 8 / 12 / 16. **Elevación:** por color de
superficie, no por sombra (las sombras se ven mal en pantallas táctiles baratas).

## 5. Movimiento

Framer Motion, con presupuesto estricto: **ninguna animación del camino crítico supera los
120 ms.**

| Interacción         | Animación                                                           |
| ------------------- | ------------------------------------------------------------------- |
| Toque en producto   | `scale 1 → 0.96 → 1` en 90 ms + halo de color que se disipa         |
| Ítem agregado       | Número flotante "+1" que sube y se desvanece (140 ms)               |
| Venta confirmada    | Pulso verde en el borde del panel (180 ms)                          |
| Error               | Shake horizontal de 6 px + borde rojo persistente hasta que se toca |
| Cambio de categoría | Crossfade de 100 ms. Sin slide: marea y no aporta                   |

Se respeta `prefers-reduced-motion`. Y existe un switch "modo performance" que apaga todo el
movimiento, para PCs viejas.

## 6. Accesibilidad y realidad operativa

- Contraste mínimo AA (4.5:1) en todo texto. AAA en los importes.
- Toda acción del POS alcanzable por teclado. Un teclado numérico USB de $3.000 es más rápido
  que cualquier pantalla táctil, y muchas barras terminan usándolo.
- Sin dependencia exclusiva del color: cada categoría lleva color **e** ícono.
- Textos de error accionables. Nunca "Error inesperado": siempre qué pasó y qué hacer.

## 7. Anti-patrones prohibidos en el modo Barra

❌ Modales de confirmación ❌ Dropdowns ❌ Tooltips (nadie hace hover con el dedo)
❌ Scroll horizontal ❌ Doble toque ❌ Long-press ❌ Gestos ❌ Toasts que tapan botones
❌ Spinners en el camino crítico (si tarda lo suficiente como para necesitar spinner, el
diseño ya falló)
