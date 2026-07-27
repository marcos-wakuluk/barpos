# BarPOS — Registro de Riesgos

Escala: Probabilidad (P) y Severidad (S) de 1 a 5. Exposición = P × S.
Se atacan primero los de exposición ≥ 12.

## Riesgos técnicos

| ID   | Riesgo                                                                 | P   | S   | Exp    | Mitigación                                                                                                                                                                                             |
| ---- | ---------------------------------------------------------------------- | --- | --- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R-01 | **Prisma + Electron: empaquetado del engine y migraciones en runtime** | 4   | 5   | **20** | Driver adapter `better-sqlite3` sin motor Rust (ADR-002); migrador propio embebido; **spike de empaquetado en la Semana 1, antes que cualquier feature**; Plan B a Kysely aislado en `infrastructure/` |
| R-02 | **Corrupción de SQLite por corte de energía**                          | 3   | 5   | **15** | WAL + `synchronous=FULL` en el commit de venta; `integrity_check` al arrancar; backup automático al cerrar caja; recomendación comercial de UPS en el manual de instalación                            |
| R-03 | **Incompatibilidad de impresoras térmicas genéricas**                  | 4   | 3   | **12** | Generador ESC/POS propio + 4 transportes intercambiables; test de impresión en el asistente; perfiles preconfigurados por marca; matriz de hardware certificado                                        |
| R-04 | Módulo nativo (`better-sqlite3`) roto tras un upgrade de Electron      | 3   | 4   | 12     | Versión de Electron fijada; `@electron/rebuild` en CI; smoke test del instalador en cada release                                                                                                       |
| R-05 | Degradación de rendimiento con cientos de miles de ventas              | 2   | 4   | 8      | Índices derivados de consultas reales; test de carga a 200k desde el Sprint 3; `EXPLAIN QUERY PLAN` como aserción de test                                                                              |
| R-06 | Fuga de memoria en operación de 8 h continuas                          | 3   | 3   | 9      | Soak test de 8 h en CI nocturno; monitoreo de heap; sin listeners sin `off`                                                                                                                            |
| R-07 | Falla de instalación en Windows por antivirus / SmartScreen            | 3   | 4   | 12     | **Firma de código con certificado EV** (compra obligatoria antes de vender); reputación SmartScreen; instalador probado en Win10 y Win11 limpios                                                       |
| R-08 | Pérdida de la clave privada de licencias                               | 1   | 5   | 5      | KMS con acceso auditado, backup en custodia física; soporte de doble clave pública para rotación                                                                                                       |
| R-09 | Backup automático que nunca se verificó y no sirve                     | 3   | 5   | **15** | Verificación obligatoria post-backup (`integrity_check`) — un backup no verificado se marca `FAILED`; restauración probada en cada release                                                             |
| R-10 | Deriva de reloj entre puestos (multipuesto v1.1)                       | 3   | 3   | 9      | El servidor LAN es la única fuente de tiempo; `occurredAt` lo asigna el servidor                                                                                                                       |

## Riesgos de producto y negocio

| ID   | Riesgo                                                               | P   | S   | Exp    | Mitigación                                                                                                                      |
| ---- | -------------------------------------------------------------------- | --- | --- | ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| R-11 | **Scope creep hacia ERP** ("¿y stock?", "¿y facturación?")           | 5   | 4   | **20** | Alcance congelado por escrito (doc 00 §3); todo pedido fuera de alcance va al backlog de plugins; se cobra aparte               |
| R-12 | Un competidor gratuito o el sistema que ya usa el cliente            | 4   | 3   | 12     | Diferenciación en **velocidad + control anti-fraude**, no en cantidad de features; demo en vivo cronometrada                    |
| R-13 | Soporte insostenible: 1 técnico para 100 clientes                    | 4   | 4   | **16** | `diagnostics.zip` de un clic; asistente de instalación; logs estructurados; escritorio remoto documentado; base de conocimiento |
| R-14 | Requisito fiscal (AFIP/ARCA) que bloquee la venta a ciertos clientes | 3   | 4   | 12     | Segmentación explícita: BarPOS emite tickets no fiscales. Plugin fiscal como producto separado en el roadmap                    |
| R-15 | El cliente pierde datos y culpa al producto                          | 3   | 5   | **15** | Backups automáticos verificados por defecto; contrato/EULA con límite de responsabilidad; restauración documentada y probada    |
| R-16 | Pirateo entre clientes del mismo rubro                               | 3   | 3   | 9      | Ver doc 05. Objetivo: encarecer, no impedir                                                                                     |
| R-17 | Dependencia de una sola persona (bus factor = 1)                     | 4   | 4   | **16** | Documentación viva (este repo); ADRs; tests como especificación ejecutable; nada de conocimiento tácito                         |

## Riesgos de UX / operación

| ID   | Riesgo                                                | P   | S   | Exp | Mitigación                                                                                                    |
| ---- | ----------------------------------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------- |
| R-18 | El cajero toca el producto equivocado en la oscuridad | 4   | 3   | 12  | Botones ≥ 96 px; color por categoría; nombre corto en mayúsculas; undo de 60 s sin fricción                   |
| R-19 | Se olvidan de abrir la caja y venden "al aire"        | 3   | 4   | 12  | Imposible por diseño: sin sesión abierta no hay grilla de venta                                               |
| R-20 | Se olvidan de cerrar la caja al terminar la noche     | 4   | 2   | 8   | Recordatorio al llegar el `dayCutoffHour`; detección de sesión huérfana al arrancar; cierre forzado por admin |
| R-21 | Pantalla táctil descalibrada o con protector sucio    | 3   | 2   | 6   | Targets grandes; sin gestos; sin elementos a menos de 16 px del borde                                         |

---

## Los tres riesgos que definen el proyecto

**R-01 (Prisma/Electron, exp. 20).** Es el único riesgo capaz de obligar a un cambio
arquitectónico tardío. Por eso el Sprint 0 es un **spike de empaquetado**: se construye un
instalador Windows que abre, migra y escribe en SQLite, **antes de escribir una sola pantalla**.
Si falla, se activa el Plan B con costo casi nulo. Descubrirlo en el Sprint 8 costaría semanas.

**R-11 (Scope creep, exp. 20).** El producto muere si intenta ser todo. La respuesta no es
técnica sino de gestión: alcance escrito, y cada pedido nuevo se contesta con "sí, en la v2 /
como plugin / se cotiza aparte". Nunca "sí, lo agrego".

**R-13 + R-17 (Soporte y bus factor, exp. 16).** Un producto vendido a cientos de clientes
que sólo una persona entiende no es un activo, es una trampa. La documentación y los tests no
son burocracia: son la condición para que el producto sea vendible como negocio.
