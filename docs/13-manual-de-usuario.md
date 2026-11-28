# BarPOS — Manual de Usuario

> Para quien vende, cierra caja o administra el local desde adentro de la aplicación.
> Para instalar el sistema, ver [`14-manual-de-instalacion.md`](14-manual-de-instalacion.md).

## 1. Antes de arrancar

BarPOS es 100% offline: no necesita internet para vender. Corre en Windows, con pantalla táctil
o mouse, y está pensado para operarse con una sola mano en una barra a oscuras.

La primera vez que un administrador entra, la aplicación pide completar un asistente breve
(nombre del local y del puesto). Se hace una sola vez.

## 2. Iniciar sesión

La pantalla de login muestra los usuarios activos como botones grandes. Tocá el tuyo y marcá tu
PIN en el teclado numérico.

- Un PIN incorrecto no dice si el usuario existe o no: es a propósito, para no revelar
  información a quien esté probando PINs al azar.
- Después de varios intentos fallidos la cuenta se bloquea temporalmente. Pedile a un encargado
  que la desbloquee desde **Usuarios**.
- Si sos administrador y todavía tenés el PIN que generó la instalación, la aplicación te lo va
  a recordar hasta que lo cambies desde **Mi PIN**.

Al entrar, cada rol aterriza en un lugar distinto:

| Rol                                        | Pantalla inicial   |
| ------------------------------------------ | ------------------ |
| Cajero / Encargado (con permiso de vender) | Pantalla de venta  |
| Administrador                              | Estado del sistema |

## 3. Vender

La pantalla de venta tiene tres partes: la tira de categorías arriba, la grilla de productos en
el centro, y el ticket a la derecha.

1. **Si no hay una caja abierta**, la aplicación pide el fondo inicial antes de dejarte vender.
   Sin turno abierto no hay venta: es la caja la que hace auditable la noche.
2. Tocá una categoría para ver sus productos.
3. Tocá un producto para agregarlo al ticket. Si lo tocás de nuevo, suma una unidad más.
4. **Deshacer** saca la última línea agregada (o resta una unidad si había más de una).
5. **Cobrar** abre el cobro en efectivo: ingresá lo que el cliente entrega y la aplicación
   calcula el vuelto solo. Nunca hagas la resta a mano ni de memoria.
6. Confirmado el cobro, el ticket se imprime solo (o queda en cola si la impresora no responde:
   ver sección 7) y el ticket en pantalla se vacía para la próxima venta.

### Anular una venta

Después de cobrar, la última venta queda visible con un botón **Anular**. Un cajero puede anular
lo que él mismo vendió; anular la venta de otro cajero requiere el permiso de un encargado. Toda
anulación pide un motivo y queda registrada en el reporte de anulaciones (sección 6) con quién
vendió y quién autorizó: es el control que le importa al dueño del local.

## 4. Caja

Desde el menú **Caja** (visible si tenés el permiso correspondiente):

- **Corte X**: muestra cuánto efectivo debería haber en el cajón en este momento, sin cerrar el
  turno. Sirve para un control a mitad de la noche.
- **Movimientos**: registrá ingresos de refuerzo, retiros o gastos que no son ventas. Todo
  movimiento pide un motivo.
- **Cerrar caja**: es un **arqueo ciego**. Contás el efectivo del cajón vos mismo, sin que la
  pantalla te muestre antes cuánto "debería" haber — si lo mostrara, contar dejaría de ser un
  control real. Al confirmar, el sistema compara lo contado contra lo esperado y muestra la
  diferencia. Si la diferencia es grande, pide una nota explicando por qué.

Una vez cerrada, la pantalla de venta vuelve a pedir abrir un turno nuevo.

## 5. Catálogo

Con el permiso correspondiente, **Categorías** y **Productos** permiten dar de alta lo que se
vende: nombre, color (para identificar el botón a media luz), categoría y precio. Cambiar el
precio de un producto queda en un historial: los tickets viejos siempre muestran el precio real
al que se vendió, aunque hoy sea otro.

Archivar una categoría exige que no tenga productos vendibles activos: primero hay que moverlos
o archivarlos.

## 6. Reportes

**Reportes** muestra, sin necesidad de reconstruir cada venta:

- **Jornada**: totales del día elegido, por medio de pago, por categoría y por producto.
- **Rango de fechas**: totales por día en un período.
- **Historial de sesiones**: cada turno cerrado, con su diferencia de arqueo.
- **Anulaciones**: quién anuló qué, por qué motivo y quién lo autorizó.

## 7. Impresión

**Impresión** (para quien administra la instalación) permite:

- Editar la plantilla del ticket: nombre, ancho de papel (58 u 80 mm), encabezado, pie, si
  muestra hora y cajero, y cantidad de copias.
- Ver una **vista previa** exacta del texto que va a salir por la impresora, sin necesitar
  hardware conectado.
- Hacer una **impresión de prueba** y revisar la cola de trabajos: cada ticket pendiente,
  impreso o fallido queda ahí. Si la impresora está desconectada, la venta **nunca se pierde**:
  el ticket queda en cola y se reintenta solo.

## 8. Backups

**Backups** (para quien administra la instalación):

- BarPOS hace una copia verificada **automáticamente al cerrar la caja** y **una vez por día**
  (a partir de las 7:00; si la PC estaba apagada, poco después de abrir la aplicación).
- Las copias viejas se depuran solas: queda una por día durante 7 días, después una por semana
  durante 4 semanas y una por mes durante 12 meses.
- Las copias se guardan **en la misma PC**. Si el disco se rompe o la roban, se pierden junto con
  la base: copiá periódicamente la carpeta de backups a un pendrive u otro equipo.
- **Hacer backup ahora** crea una copia verificada en el momento.
- Cada backup queda listado con su estado: verificado o fallido.
- **Restaurar** reemplaza la base en uso por una copia anterior. Es una acción que reinicia la
  aplicación y pide escribir una palabra de confirmación a propósito: no hay deshacer una vez
  confirmada, aunque el sistema archiva la base actual antes de tocar nada, por si hace falta
  volver atrás.

## 9. Preguntas frecuentes

**¿Por qué no veo un producto en la pantalla de venta?**
Puede estar archivado, inactivo, o en una categoría distinta a la que tenés seleccionada.

**Anulé una venta por error, ¿se puede deshacer la anulación?**
No. Las ventas y sus anulaciones son registros permanentes (nunca se editan ni se borran):
es lo que hace que el reporte de anulaciones sea confiable. Registrá una venta nueva si hace
falta.

**Cerré la caja con diferencia, ¿es grave?**
Depende del monto y de la explicación. El sistema deja la diferencia y la nota escritas para
siempre en el historial de sesiones: es información para el dueño, no un error del sistema.

**No puedo entrar a una pantalla que antes sí veía.**
Es un cambio de permisos. Los permisos los verifica el proceso principal de la aplicación, no
la pantalla: si no podés entrar, es porque tu rol actual no lo permite. Consultá con un
administrador.

Para problemas técnicos (la aplicación no arranca, la base parece dañada, hay que restaurar un
backup a mano), ver [`16-runbook-soporte.md`](16-runbook-soporte.md).
