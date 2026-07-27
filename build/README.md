# Recursos de build

Aca van los recursos que consume `electron-builder`:

- `icon.ico` — icono de Windows (256x256, multi-resolucion). **Pendiente.**
- `icon.png` — icono de Linux (512x512). **Pendiente.**
- `installerIcon.ico`, `uninstallerIcon.ico` — opcionales.

Mientras no existan, `electron-builder` usa el icono por defecto de Electron.
Antes de la v1.0 es obligatorio reemplazarlos: un instalador con el icono de
Electron le dice al cliente que el producto no esta terminado.
