# BarPOS — Casos de Uso y Flujos

## 1. Catálogo de casos de uso

Nomenclatura: `CU-<módulo>-<n>`. Prioridad: **P0** = MVP, **P1** = v1.0 comercial, **P2** = post.

### Autenticación y usuarios

| ID        | Caso de uso                                        | Actor     | Prio |
| --------- | -------------------------------------------------- | --------- | ---- |
| CU-AUTH-1 | Iniciar sesión con PIN                             | Cajero    | P0   |
| CU-AUTH-2 | Cerrar sesión / bloquear pantalla                  | Cajero    | P0   |
| CU-AUTH-3 | Cambio rápido de usuario sin cerrar la caja        | Cajero    | P1   |
| CU-AUTH-4 | Crear / editar / desactivar usuario                | Admin     | P0   |
| CU-AUTH-5 | Asignar rol y permisos                             | Admin     | P1   |
| CU-AUTH-6 | Autorizar acción con PIN de supervisor (elevación) | Encargado | P0   |
| CU-AUTH-7 | Resetear PIN de un usuario                         | Admin     | P1   |

### Catálogo

| ID       | Caso de uso                                         | Actor | Prio |
| -------- | --------------------------------------------------- | ----- | ---- |
| CU-CAT-1 | Crear / editar / archivar categoría                 | Admin | P0   |
| CU-CAT-2 | Reordenar categorías (drag & drop)                  | Admin | P1   |
| CU-CAT-3 | Crear / editar / archivar producto                  | Admin | P0   |
| CU-CAT-4 | Cambiar precio (queda en historial)                 | Admin | P0   |
| CU-CAT-5 | Cambio masivo de precios (% o monto)                | Admin | P1   |
| CU-CAT-6 | Diseñar la grilla del POS (posición, color, tamaño) | Admin | P1   |
| CU-CAT-7 | Importar catálogo desde CSV/XLSX                    | Admin | P1   |
| CU-CAT-8 | Gestionar listas de precio (Happy Hour)             | Admin | P2   |

### Caja

| ID        | Caso de uso                                  | Actor     | Prio |
| --------- | -------------------------------------------- | --------- | ---- |
| CU-CASH-1 | Abrir caja con fondo inicial                 | Cajero    | P0   |
| CU-CASH-2 | Registrar ingreso / retiro de efectivo       | Encargado | P0   |
| CU-CASH-3 | Registrar gasto                              | Encargado | P1   |
| CU-CASH-4 | Cierre de caja con arqueo ciego              | Encargado | P0   |
| CU-CASH-5 | Imprimir comprobante de cierre (Z)           | Encargado | P0   |
| CU-CASH-6 | Corte parcial de control (X, no cierra)      | Encargado | P1   |
| CU-CASH-7 | Forzar cierre de una sesión huérfana (crash) | Admin     | P0   |

### Ventas ⭐

| ID         | Caso de uso                                       | Actor     | Prio |
| ---------- | ------------------------------------------------- | --------- | ---- |
| CU-SALE-1  | **Venta de un toque** (producto → venta cerrada)  | Cajero    | P0   |
| CU-SALE-2  | Venta multi-ítem (acumular y cobrar)              | Cajero    | P0   |
| CU-SALE-3  | Deshacer el último ítem agregado                  | Cajero    | P0   |
| CU-SALE-4  | Anular la última venta (undo, ventana de 60 s)    | Cajero    | P0   |
| CU-SALE-5  | Anular una venta anterior (requiere autorización) | Encargado | P0   |
| CU-SALE-6  | Seleccionar medio de pago                         | Cajero    | P0   |
| CU-SALE-7  | Calcular vuelto                                   | Cajero    | P0   |
| CU-SALE-8  | Aplicar descuento (requiere permiso)              | Encargado | P1   |
| CU-SALE-9  | Reimprimir un ticket                              | Cajero    | P1   |
| CU-SALE-10 | Buscar producto por nombre/código (teclado)       | Cajero    | P1   |
| CU-SALE-11 | Cuenta abierta / tarjeta de consumo               | Cajero    | P2   |

### Reportes

| ID       | Caso de uso                                     | Actor | Prio |
| -------- | ----------------------------------------------- | ----- | ---- |
| CU-REP-1 | Ventas de la jornada (totales + medios de pago) | Admin | P0   |
| CU-REP-2 | Ventas por rango de fechas                      | Admin | P0   |
| CU-REP-3 | Ranking por producto                            | Admin | P0   |
| CU-REP-4 | Ventas por categoría                            | Admin | P0   |
| CU-REP-5 | Rendimiento por cajero                          | Admin | P1   |
| CU-REP-6 | Curva horaria (detectar el pico de la noche)    | Admin | P1   |
| CU-REP-7 | Historial de sesiones de caja y diferencias     | Admin | P0   |
| CU-REP-8 | Reporte de anulaciones (control de fraude)      | Admin | P0   |
| CU-REP-9 | Exportar a CSV / XLSX / PDF                     | Admin | P1   |

### Plataforma

| ID        | Caso de uso                                     | Actor      | Prio |
| --------- | ----------------------------------------------- | ---------- | ---- |
| CU-SYS-1  | Activar licencia (online u offline por archivo) | Instalador | P0   |
| CU-SYS-2  | Validar licencia en cada arranque               | Sistema    | P0   |
| CU-SYS-3  | Configurar impresora + test de impresión        | Instalador | P0   |
| CU-SYS-4  | Personalizar plantilla de ticket                | Admin      | P0   |
| CU-SYS-5  | Backup manual                                   | Admin      | P0   |
| CU-SYS-6  | Backup automático programado                    | Sistema    | P0   |
| CU-SYS-7  | Restaurar backup                                | Admin      | P0   |
| CU-SYS-8  | Ver logs / exportar diagnóstico                 | Admin      | P1   |
| CU-SYS-9  | Asistente de primera configuración              | Instalador | P1   |
| CU-SYS-10 | Buscar e instalar actualizaciones               | Admin      | P1   |

---

## 2. CU-SALE-1 — Venta de un toque (el caso que define el producto)

### Precondiciones

Usuario autenticado · sesión de caja `OPEN` en este dispositivo · licencia válida.

### Flujo principal

```
1. El cajero toca el botón "FERNET".
2. [RENDERER · 0 ms]  El botón responde: escala 0.96, halo de color, número flotante "+1".
                      El total en pantalla se actualiza optimistamente.
3. [RENDERER]         Se despacha `sales.register` con un clientRequestId (UUIDv7).
4. [MAIN · guardas]   licencia → sesión → autenticación → permiso → validación Zod.
5. [MAIN · use case]
     5.1  Idempotencia: ¿existe una venta con ese clientRequestId? → devolver la existente.
     5.2  Resolver precio vigente (lista activa o precio base).
     5.3  Construir el agregado Sale (invariantes: total = Σ líneas; total ≥ 0).
     5.4  Reservar saleNumber = MAX(saleNumber)+1 dentro de la MISMA transacción.
     5.5  TRANSACCIÓN (synchronous=FULL):
            INSERT sales · INSERT sale_lines · INSERT payments
            INSERT outbox_events('SaleRegistered')
          COMMIT   ← la venta ya es indestructible
6. [MAIN · async]     Encolar PrintJob · publicar el evento · actualizar totales de la caja.
7. [RENDERER]         Confirmación (la UI ya lo mostraba: sólo se estabiliza el estado).
8. [IMPRESORA]        El ticket sale, en paralelo.
```

**Presupuesto de latencia (p99):** IPC ida 5 ms · guardas 3 ms · resolución de precio 1 ms
(cache) · transacción 8 ms · IPC vuelta 5 ms = **~22 ms reales**. El objetivo de 400 ms tiene
un margen de 18×, que existe para absorber máquinas viejas y bases grandes.

### Flujos alternativos

| Situación              | Comportamiento                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| No hay caja abierta    | Bloqueo _antes_ de la pantalla de venta, no después del toque. La grilla no se muestra sin caja abierta                            |
| Producto inactivo      | No aparece en la grilla. Imposible por construcción                                                                                |
| Falla la transacción   | Se revierte el optimistic update, toast rojo persistente, se registra en el log. **No hay reintento automático:** el cajero decide |
| Impresora caída        | La venta se completa igual. Indicador de impresora en rojo en la barra superior. Los tickets quedan en cola                        |
| Doble toque accidental | Dos ventas legítimas (es el comportamiento correcto en una barra). El undo de 60 s cubre el error                                  |

### Postcondiciones

Venta persistida · total del turno actualizado · evento en outbox · trabajo de impresión encolado.

---

## 3. CU-SALE-2 — Venta multi-ítem

Un solo cliente pide 3 fernet y 2 cervezas. Modo "acumular":

```
Toque en producto  ──▶  agrega línea al ticket en curso (panel lateral derecho)
Toque sostenido    ──▶  ✗ NO se usa (guantes, manos mojadas)
+ / − en la línea  ──▶  ajusta cantidad
Botón COBRAR       ──▶  panel de pago (efectivo por defecto, un toque = cerrar)
```

**Decisión de UX:** el modo se determina por configuración del puesto, no por un toggle que
el cajero pueda mover sin querer. Una barra de shots opera en modo "un toque"; una barra de
tragos opera en modo "acumular". Son negocios distintos, se configuran distinto.

**Atajos de teclado (un teclado numérico USB es más rápido que la pantalla):**
`0-9` cantidad · `+` repetir última línea · `Enter` cobrar en efectivo · `Esc` deshacer ítem ·
`F1..F12` productos favoritos.

---

## 4. CU-CASH-4 — Cierre de caja con arqueo ciego

```
1. El encargado toca CERRAR CAJA (requiere permiso `cash.close`).
2. El sistema NO muestra el total esperado.
3. El encargado ingresa lo contado, desglosado por medio de pago.
4. Recién ahí el sistema revela:
        Esperado   $ 482.500
        Contado    $ 479.000
        Diferencia $  -3.500   ⚠ FALTANTE
5. Si |diferencia| > umbral configurable → observación obligatoria.
6. TRANSACCIÓN: se cierra la sesión, se persisten los totales congelados.
7. Se imprime el comprobante Z.
8. Se dispara un backup automático.
9. Ninguna venta puede registrarse contra una sesión cerrada. Nunca.
```

El cálculo de `expectedCents`:

```
fondo inicial
  + Σ ventas en efectivo (no anuladas)
  − Σ anulaciones en efectivo
  + Σ ingresos
  − Σ retiros
  − Σ gastos
```

Los medios de pago electrónicos se concilian por separado: no están en el cajón.

---

## 5. CU-SALE-5 — Anulación con autorización

```
1. El cajero busca la venta en el historial del turno.
2. Toca ANULAR.
3. El sistema exige: motivo (lista + texto libre) y PIN de un usuario con `sale.void`.
4. Se genera una venta nueva de tipo VOID que referencia a la original,
   con importes en negativo. La original pasa a status VOIDED.
   ⚠ La venta original NO se modifica en sus importes ni se borra.
5. Se registra en AuditLog con ambos usuarios: quien opera y quien autoriza.
6. Los totales de caja se recalculan.
7. Aparece en el reporte de anulaciones.
```

> **El robo clásico en una barra** es vender, embolsar el efectivo y anular. Por eso: toda
> anulación exige un segundo usuario, queda en un reporte dedicado, y el reporte muestra
> anulaciones por cajero. El sistema no impide el fraude; lo hace **visible**, que es lo que
> el dueño está comprando.

---

## 6. Máquinas de estado

**Sesión de caja**

```
        openSession                closeSession
  ∅ ──────────────▶ OPEN ────────────────────▶ CLOSED  (terminal)
                     │
                     └──▶ forceClose (rol admin, motivo obligatorio) ──▶ CLOSED
```

Invariante: como máximo **una** sesión `OPEN` por `deviceId`. Garantizado por un índice único
parcial: `CREATE UNIQUE INDEX ux_open_session ON cash_sessions(device_id) WHERE status='OPEN'`.
La garantía vive en el motor de base, no en una validación de aplicación.

**Venta**

```
  ∅ ──registerSale──▶ COMPLETED ──voidSale──▶ VOIDED  (terminal)
```

**Trabajo de impresión**

```
  PENDING ──▶ PRINTING ──▶ DONE
      │            │
      │            └──▶ FAILED ──(reintento con backoff, máx 3)──▶ PENDING
      └──▶ CANCELLED (manual)
```

---

## 7. Flujo de arranque de la aplicación

```
main.ts
 ├─ 1. Instancia única (evita dos apps sobre la misma base)
 ├─ 2. Cargar config (%APPDATA%/BarPOS/config.json)
 ├─ 3. Abrir SQLite + PRAGMAs
 ├─ 4. Migrador propio: ¿pendientes? → backup automático → aplicar → verificar
 ├─ 5. Calcular MachineId
 ├─ 6. Validar licencia  ──inválida──▶ ventana de activación (bloqueante)
 ├─ 7. Construir el contenedor de dependencias (DI)
 ├─ 8. Registrar los handlers IPC
 ├─ 9. Recuperación: ¿sesión OPEN de una businessDate anterior? → avisar al admin
 ├─10. Precalentar la cache de catálogo (una query, la grilla se pinta instantánea)
 ├─11. Crear la BrowserWindow → login
 └─12. Arrancar workers: cola de impresión, scheduler de backups
```

**Presupuesto:** pasos 1–10 en < 800 ms. La ventana se crea _oculta_ y se muestra en
`ready-to-show`, con `backgroundColor` igual al del tema: cero flash blanco. Detalle chico
que en un boliche a oscuras se nota muchísimo.
