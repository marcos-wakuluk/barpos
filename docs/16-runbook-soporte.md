# BarPOS — Runbook de Soporte

> Para quien atiende un llamado de soporte técnico. Guía de diagnóstico y resolución de los
> problemas más comunes en producción, ordenada de "lo primero que hay que mirar" a "casos
> puntuales".

## 0. Antes de tocar nada

Un boliche con la caja abierta y clientes en la puerta no es el momento de experimentar.
Priorizá siempre:

1. **Que se pueda seguir vendiendo**, aunque sea en modo degradado.
2. **No perder datos**: nunca borres ni sobrescribas la base de datos sin haber confirmado que
   hay un backup reciente.
3. Recién después, diagnosticar la causa raíz.

## 1. Primer diagnóstico: Estado del sistema

Con cualquier problema, lo primero es pedirle al cliente (o entrar remotamente) a **Estado del
sistema** → botón **Ejecutar** del autodiagnóstico. Corre una batería de chequeos contra la base
real (integridad, escritura, PRAGMAs) y muestra el resultado en segundos.

Si la aplicación ni siquiera abre, ver la sección 3.

## 2. Recolectar información

Los registros (logs) rotan automáticamente en la carpeta de datos del usuario:

```
%APPDATA%\BarPOS\logs\
```

Para pedirle logs a un cliente sin explicarle rutas de Windows, guialo a **Estado del sistema**
→ botón para abrir la carpeta de logs, y que comprima esa carpeta entera.

Información mínima para cualquier ticket:

- Versión de BarPOS (visible en Estado del sistema).
- Windows: versión y arquitectura.
- Qué estaba haciendo el usuario cuando pasó (pantalla, acción).
- Si el problema es reproducible o pasó una sola vez.
- Los logs de la carpeta de arriba.

## 3. La aplicación no abre / se cierra sola

1. Pedí que reintenten abrir una vez más (descartar un cuelgue puntual del sistema operativo).
2. Revisá el log más reciente en `logs\` buscando `"Fallo el arranque"` o una traza de excepción
   cerca del final del archivo.
3. Causas típicas:
   - **Base de datos dañada** (corte de luz en medio de una escritura, disco con errores): el
     log muestra `DB_CORRUPTED`. Ir a la sección 5 (restaurar backup).
   - **Antivirus bloqueando el ejecutable o la carpeta de datos**: agregar excepción para
     `%APPDATA%\BarPOS` y la carpeta de instalación.
   - **Permisos de carpeta**: `%APPDATA%\BarPOS` debe ser escribible por el usuario de Windows
     que corre la aplicación.
4. Si nada de esto resuelve, desinstalar y reinstalar la última versión **sin tocar**
   `%APPDATA%\BarPOS` (los datos no se tocan al desinstalar).

## 4. La caja no cierra / diferencia inesperada

- El arqueo es ciego a propósito (ver manual de usuario, sección 4): el cajero cuenta sin ver el
  esperado. Una diferencia grande pide una nota — no es un bug, es el control funcionando.
- Si el cajero jura que contó bien y la diferencia no tiene explicación, revisá **Reportes →
  Anulaciones** del turno: una anulación posterior al cierre, o una venta con medio de pago mal
  cargado, son las causas más comunes.
- La caja **nunca se puede cerrar dos veces** ni vender contra una caja cerrada: si el sistema lo
  impide, es la regla de negocio funcionando, no un error.

## 5. Restaurar un backup

Usar solo cuando la base actual está dañada, corrupta, o el cliente pide volver a un estado
anterior. Es una operación **guiada** desde la aplicación:

1. **Estado del sistema** → confirmar que el autodiagnóstico falla o muestra `DB_CORRUPTED`
   antes de restaurar (no restaures preventivamente sin motivo: se pierde todo lo vendido desde
   el backup elegido).
2. **Backups** → elegir el backup más reciente con estado **Verificado**.
3. **Restaurar** → escribir la palabra de confirmación pedida. La aplicación:
   - Archiva la base actual (por si hace falta algo de ahí después) en la carpeta de backups,
     con el prefijo `pre-restore-`.
   - Reemplaza la base en uso por el backup elegido.
   - Reinicia la aplicación sola.
4. Verificar después: **Estado del sistema** → autodiagnóstico en verde, y que el turno y las
   ventas recientes esperadas estén ahí.

Si no hay ningún backup verificado disponible, escalar: no hay forma segura de restaurar sin
uno.

## 6. Impresora no imprime

1. **Impresión** → revisar la cola: si hay trabajos en estado **Fallido** o acumulándose en
   **Pendiente**, la impresora no está respondiendo.
2. Confirmar que la impresora tiene papel, está encendida y conectada por la vía configurada
   (red TCP:9100 es lo soportado en esta versión — ver manual de instalación, sección 5).
3. Hacer clic en **Imprimir de prueba** después de resolver la conexión física: los trabajos
   pendientes se reintentan solos, no hace falta reimprimir manualmente cada venta.
4. **Las ventas nunca se pierden por esto**: aunque la impresora esté desconectada toda la
   noche, la cola guarda cada ticket para cuando vuelva a estar disponible.

## 7. Usuario bloqueado / olvidó el PIN

- **Bloqueo por intentos fallidos**: un administrador o encargado va a **Usuarios**, busca al
  usuario y lo desbloquea.
- **Olvidó el PIN**: no hay recuperación de PIN por el propio usuario (a propósito: es lo que
  evita que cualquiera lo resetee). Un administrador va a **Usuarios** y le asigna un PIN nuevo
  desde ahí.
- **Se perdió el acceso del único administrador**: contactar a soporte de nivel 2. El sistema
  impide desactivar o degradar al último administrador activo desde la propia aplicación, así
  que la recuperación en ese caso es un procedimiento manual sobre la base de datos y requiere
  acceso directo al archivo (fuera del alcance de este runbook; escalar).

## 8. Reportar un bug

Antes de escalar a desarrollo, confirmar:

- [ ] Es reproducible, o se documentaron los pasos exactos que llevaron al problema.
- [ ] Se adjuntaron los logs de la sección 2.
- [ ] Se probó en la última versión disponible.
- [ ] No es uno de los comportamientos "raros a propósito" documentados en este runbook o en el
      manual de usuario (arqueo ciego, mismo error para usuario/PIN incorrecto, etc.).

## 9. Niveles de escalamiento

| Nivel                  | Alcance               | Ejemplos                                                                               |
| ---------------------- | --------------------- | -------------------------------------------------------------------------------------- |
| 1 — Soporte telefónico | Este runbook completo | Caja, impresión, usuarios, backups                                                     |
| 2 — Técnico de campo   | Acceso físico a la PC | Reinstalación, antivirus, hardware de impresora                                        |
| 3 — Desarrollo         | Bug del software      | Comportamiento no documentado, dato inconsistente que sobrevive a un backup restaurado |

Ver también [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md) para problemas específicos del entorno de
desarrollo (no aplica a una instalación de cliente).
