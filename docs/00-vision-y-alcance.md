# BarPOS — Visión y Alcance

> Documento maestro. Todo lo demás deriva de acá.

## 1. Tesis del producto

El 90% de los POS del mercado son sistemas administrativos con una pantalla de venta pegada
encima. BarPOS invierte la prioridad: **es una pantalla de venta con la administración mínima
indispensable pegada detrás**.

La métrica que define el producto es una sola:

> **Tiempo desde que el cajero toca el botón hasta que la venta está persistida y el ticket
> saliendo: < 150 ms percibidos, < 400 ms reales (p99).**

Todo lo que compita con esa métrica se saca o se mueve a segundo plano.

## 2. Contexto real de uso (esto define la arquitectura)

Es importante entender el entorno físico, porque justifica decisiones que de otro modo
parecerían sobre-ingeniería:

| Condición real                                     | Consecuencia de diseño                                                            |
| -------------------------------------------------- | --------------------------------------------------------------------------------- |
| Boliche a oscuras, luces estroboscópicas           | Tema oscuro obligatorio, alto contraste, color como canal primario de información |
| Cajero con las manos mojadas / guantes             | Targets táctiles ≥ 96 px, sin gestos, sin drag, sin long-press                    |
| Ruido: no se escucha el feedback sonoro            | Feedback **visual** inmediato y háptico si el hardware lo soporta                 |
| Cola de 40 personas, presión                       | Cero modales, cero confirmaciones, undo en vez de confirm                         |
| Se corta la luz / se cuelga la PC                  | Durabilidad transaccional real (WAL + `synchronous=FULL` en el commit de venta)   |
| No hay internet, o hay wifi de evento inutilizable | 100% offline. Internet nunca en el camino crítico                                 |
| El cajero puede ser distinto cada noche            | Aprendizaje < 5 minutos, sin manual                                               |
| El dueño desconfía del cajero                      | Auditoría completa, anulaciones trazables, arqueo ciego (blind close)             |
| La impresora se traba con papel                    | **La venta nunca depende de la impresora**                                        |

## 3. Qué es y qué NO es

**Es:**

- Un POS de barra de altísima velocidad, monopuesto o multipuesto en LAN.
- Un sistema de control de caja por turno con arqueo y trazabilidad.
- Un producto licenciable y vendible a cientos de clientes.

**No es (y no lo será):**

- Un ERP, ni contabilidad, ni facturación electrónica AFIP/ARCA en el MVP.
- Un sistema de stock por receta/insumos (sí control de stock simple opcional, post-MVP).
- Un sistema de mesas/comandas con estados de cocina (eso es un producto distinto).
- Un sistema de reservas, RRPP o control de acceso.

> **Decisión de producto:** la facturación fiscal se trata como un _plugin_ opcional del
> post-MVP, no como una funcionalidad del core. El core emite _tickets no fiscales_ (comanda
> de barra), que es exactamente lo que usan hoy el 95% de las barras de boliche.

## 4. Modelos de venta soportados

Esto es clave y muchos POS lo ignoran. La barra de boliche opera de tres formas distintas:

1. **Venta directa (MVP).** El cliente paga en la barra, el cajero toca el producto, sale el
   ticket. Un toque = una venta.
2. **Venta por ficha / vale (MVP+).** Una caja central vende fichas; la barra las canjea.
   Se modela como dos estaciones con roles distintos: `CAJA` emite, `BARRA` redime.
3. **Cuenta abierta / tarjeta de consumo (v1.1).** Se acumula consumo contra un identificador
   (tarjeta NFC, número, pulsera) y se cobra a la salida.

El modelo de datos se diseña desde el día 1 para soportar los tres, aunque la UI del MVP
sólo exponga el (1).

## 5. Personas

| Persona                   | Objetivo                                                  | Frecuencia de uso      |
| ------------------------- | --------------------------------------------------------- | ---------------------- |
| **Cajero**                | Vender rápido y no equivocarse. No le importa el sistema. | 6 h/noche, intensivo   |
| **Encargado de barra**    | Abrir/cerrar caja, anular errores, controlar cajeros      | Varias veces por noche |
| **Dueño / administrador** | Saber cuánto se vendió, de qué, y si le robaron           | 10 min/día             |
| **Técnico instalador**    | Instalar, configurar impresora, activar licencia          | 1 vez por cliente      |

La UI del cajero y la UI del administrador son **dos aplicaciones distintas dentro del mismo
binario**, con lenguajes visuales distintos. No se mezclan.

## 6. Restricciones no funcionales (contrato de calidad)

| #     | Requisito               | Objetivo                                   | Cómo se mide                      |
| ----- | ----------------------- | ------------------------------------------ | --------------------------------- |
| NFR-1 | Arranque en frío        | < 3 s hasta pantalla de login              | Métrica en el log de arranque     |
| NFR-2 | Latencia de venta (p99) | < 400 ms toque → commit                    | Instrumentación en el caso de uso |
| NFR-3 | Volumen                 | 200.000 ventas sin degradación perceptible | Test de carga sintético           |
| NFR-4 | Durabilidad             | Cero ventas perdidas ante corte de energía | Test de kill -9 / corte           |
| NFR-5 | Disponibilidad offline  | 100% de la funcionalidad sin red           | Suite E2E con red desactivada     |
| NFR-6 | Footprint               | < 400 MB instalado, < 300 MB RAM en uso    | Medición en release               |
| NFR-7 | Instalación             | < 2 min, sin dependencias externas         | Test manual en Windows limpio     |
| NFR-8 | Recuperación            | Restaurar backup en < 5 min                | Runbook probado                   |

## 7. Plataformas

- **Objetivo primario:** Windows 10/11 x64. Es lo que hay en el 100% de las barras.
- **Se mantiene la portabilidad** (nada de APIs exclusivas de Windows en el dominio); Linux
  es un objetivo secundario realista para hardware de bajo costo (mini PC), post-v1.
- Resolución mínima soportada: 1366×768. Objetivo: 1920×1080 táctil.

## 8. Definición de éxito comercial

El producto está listo para vender cuando:

1. Un instalador puede dejarlo operativo en un cliente nuevo en < 30 minutos.
2. Sobrevive una noche completa de operación real (8 h, ~1.500 ventas) sin intervención.
3. El dueño puede cerrar caja y entender el reporte sin que nadie le explique.
4. La licencia impide el uso en una segunda máquina sin activación.
5. Existe un procedimiento de backup/restore probado y documentado.
