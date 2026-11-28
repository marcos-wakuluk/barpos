# BarPOS — Manual de Instalación

> Para el técnico que instala el sistema en la PC del local.
> Para el uso diario de la aplicación, ver [`13-manual-de-usuario.md`](13-manual-de-usuario.md).

## 1. Requisitos

- Windows 10 o superior, 64 bits.
- 4 GB de RAM, 500 MB libres en disco (la base de datos crece con el uso; calculá margen para
  varios años de ventas).
- Impresora térmica ESC/POS (opcional al instalar: la aplicación funciona sin impresora
  conectada y encola los tickets hasta que haya una — ver sección 5).
- No hace falta conexión a internet para operar. Solo se usa, si está disponible, para buscar
  actualizaciones (sección 6).

## 2. Instalar

1. Ejecutá `BarPOS-Setup-<versión>.exe`.
2. El instalador NSIS deja elegir la carpeta de instalación y crea accesos directos en el
   escritorio y el menú inicio.
3. **Importante**: desinstalar la aplicación **nunca borra los datos del cliente** (base de
   ventas, backups, configuración). Quedan en la carpeta de datos del usuario de Windows
   (`%APPDATA%\BarPOS`), separada de la carpeta de instalación.

## 3. Primer arranque

Al abrir la aplicación por primera vez:

1. Se crea la base de datos y se aplican las migraciones automáticamente.
2. Se genera un usuario **administrador** con un PIN aleatorio, escrito una única vez en un
   archivo de texto (`PRIMER-ACCESO.txt`) junto a los datos de la instalación. Anotá ese PIN o
   dejá el archivo a mano: hace falta para el primer login.
3. Entrá con el usuario **admin** y ese PIN.
4. La aplicación va a pedir completar el **asistente de primera configuración**: nombre del
   local (aparece en tickets y reportes) y nombre de este puesto (por ejemplo, "Barra 1"). Se
   completa una sola vez.
5. Cambiá el PIN del administrador desde **Mi PIN** apenas puedas. Mientras no lo cambies, ese
   PIN generado en la instalación sigue siendo la credencial de toda la instalación.
6. Borrá `PRIMER-ACCESO.txt` una vez que cambiaste el PIN.

## 4. Dar de alta al personal

Desde **Usuarios** (con el administrador), creá un usuario por cada persona que va a operar el
sistema, con el rol que corresponda:

| Rol           | Puede                                                                           |
| ------------- | ------------------------------------------------------------------------------- |
| Cajero        | Vender, anular lo propio, abrir caja                                            |
| Encargado     | Todo lo del cajero, más anular ventas de otros, cerrar caja, catálogo, reportes |
| Administrador | Todo, incluyendo usuarios, backups, impresión y ajustes                         |

Cada usuario entra con un PIN propio (4 a 6 dígitos; un administrador necesita 6).

## 5. Configurar la impresora

Desde **Impresión**, definí el ancho del papel (58 u 80 mm) y el contenido del ticket
(encabezado, pie, si muestra hora y cajero). La pantalla incluye una vista previa exacta del
texto que va a salir, sin necesitar la impresora conectada, y un botón de **impresión de
prueba**.

Si la impresora se desconecta durante el servicio, ninguna venta se pierde: el ticket queda
encolado y se reintenta solo cuando vuelve a estar disponible. Revisá el estado de la cola desde
la misma pantalla.

> El transporte de red (impresora Ethernet, puerto 9100) está soportado. La conexión directa por
> el spooler de Windows (impresora USB instalada como impresora del sistema) todavía no está
> implementada en esta versión: si el local usa una impresora USB, contactá a soporte.

## 6. Actualizaciones

BarPOS puede buscar e instalar actualizaciones automáticamente desde **Estado del sistema**
(sección visible para administradores). En esta versión, el mecanismo está cableado pero
**no hay un feed de actualizaciones publicado todavía**: el botón de buscar actualizaciones va a
informar que no hay ninguna disponible hasta que el proveedor publique un release firmado.

## 7. Backups

BarPOS hace backups automáticos al cerrar la caja y una vez por día, y también permite crearlos a
mano desde **Backups**. Cada backup se verifica al crearse (integridad de la base) y queda listado
con su estado. Restaurar un backup es una operación guiada que archiva la base actual antes de
reemplazarla y reinicia la aplicación — ver [`13-manual-de-usuario.md`](13-manual-de-usuario.md#8-backups).

**Recomendación mínima**: las copias quedan en el mismo equipo, así que conviene copiar la carpeta
de backups a un pendrive u otra PC al menos una vez por semana.

## 8. Verificación de la instalación

Antes de dejar el local operando, verificá desde **Estado del sistema**:

- El panel de base de datos muestra integridad OK.
- El botón **Ejecutar** del autodiagnóstico completa en verde.
- Se puede: dar de alta un producto de prueba, abrir caja, cobrar una venta, cerrar caja y ver
  el resultado en **Reportes**.

Si algo falla, ver [`16-runbook-soporte.md`](16-runbook-soporte.md) y
[`TROUBLESHOOTING.md`](TROUBLESHOOTING.md).

## 9. Desinstalación

Desinstalar desde el Panel de Control de Windows. Los datos (`%APPDATA%\BarPOS`) **no se
borran**: si hace falta reinstalar, la aplicación los va a encontrar y seguir usando.
