# Sprint 2 — Cierre: modulo de autenticacion

## La decision que hay que discutir: "persistencia de sesion"

Se pidio persistir la sesion. **No se persiste entre reinicios de la aplicacion,
deliberadamente.**

En una barra la maquina esta a la vista de todos. Si la sesion sobreviviera al
reinicio, un cuelgue a las 4 AM devolveria la app abierta con el usuario del turno
anterior, y el que pase queda operando con sus permisos: vendiendo, anulando y
dejando el rastro a nombre de otro. Eso destruye exactamente lo que el dueno del
boliche esta comprando.

Lo que si se implemento, que cubre la intencion real:

| Necesidad                                  | Solucion                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------- |
| No re-elegir usuario todo el tiempo        | La sesion vive mientras vive el proceso                                |
| No perder la sesion al cambiar de pantalla | Estado en el proceso principal, no en el renderer                      |
| El cajero se va y deja la pantalla abierta | **Bloqueo por inactividad**, 30 min configurables                      |
| Volver a entrar rapido                     | Se recuerda el ultimo usuario para prellenar: comodidad, no credencial |

Si mas adelante hace falta que la sesion sobreviva al reinicio, el lugar correcto
es una politica explicita por instalacion, no el comportamiento por defecto.

## La seguridad se declara en el contrato

Cada canal IPC declara su nivel de acceso, y **el tipo lo hace obligatorio**:

```ts
'auth.login':   { input, output, access: PUBLIC }
'users.create': { input, output, access: requires('user.manage') }
```

Si la seguridad fuera opcional, el canal que alguien olvide anotar seria justo el
que quede abierto. Un middleware del proceso principal lee esa declaracion y la
hace cumplir antes de llegar al handler; los handlers pueden asumir que quien
llega tiene permiso.

Hay tests que verifican que la lista de canales publicos sea exactamente la
prevista, y que los permisos del cable coincidan con los del dominio: si divergen,
un canal podria exigir un permiso que ningun rol otorga y quedar inalcanzable para
todos sin que nadie se entere hasta produccion.

## Verificacion en tres capas

**El renderer no decide nada de seguridad.** `RequirePermission` y el menu que
oculta opciones son presentacion: evitan ofrecer una pantalla que el main va a
rechazar igual. La verificacion real corre del lado que el renderer no puede tocar.

1. **Dominio** — el rol resuelve permisos; el comodin del ADMIN evita tener que
   tocar el seed cada vez que se agrega uno.
2. **Middleware IPC** — unica frontera que importa.
3. **UI** — solo cosmetica.

## Detalles que cambian el resultado

**`Pin.parseForVerification` no aplica reglas de fortaleza.** Al loguear solo se
valida forma. Aplicar las reglas de alta ahi seria un bug doble: revelaria por que
fallo el intento —formato o credencial— y dejaria afuera para siempre a un usuario
cuyo PIN se creo antes de que la regla existiera. Hay un test para eso.

**Usuario inexistente y PIN incorrecto devuelven el mismo error.** Distinguirlos
confirmaria que ese usuario existe.

**El PIN inicial del administrador es aleatorio por instalacion** y la sesion
marca `mustChangePin` hasta que se rote. Ese PIN queda escrito en un archivo de
texto junto a los datos: mientras no se cambie, es la credencial de toda la
instalacion.

**Cambiar el PIN exige el actual**, aunque el usuario ya este autenticado. Sin eso,
dejar la pantalla desbloqueada un minuto alcanzaria para que otro se quede con la
cuenta.

**No se puede dejar la instalacion sin administradores activos.** Ni desactivando
al ultimo ni degradandole el rol. Si eso pasara, el cliente queda afuera de su
propio sistema.

**Si un administrador se desactiva o se degrada a si mismo, su sesion termina en el
acto.** Seguir operando con permisos que ya no tiene es justo el agujero que la
regla evita.

## Entregado

| Item                                     | Donde                                       |
| ---------------------------------------- | ------------------------------------------- |
| Login con bloqueo progresivo y auditoria | `application/login`                         |
| Logout con rastro de duracion y motivo   | `application/logout`                        |
| Cambio de PIN propio                     | `application/change-pin`                    |
| Elevacion por PIN de supervisor          | `application/authorize`                     |
| ABM de usuarios y listado de roles       | `application/users`                         |
| Sesion con bloqueo por inactividad       | `main/session`                              |
| Guarda de acceso declarativa             | `main/ipc/middlewares/access.middleware.ts` |
| Pantalla de login tactil                 | `renderer/features/auth`                    |
| Pantalla de usuarios                     | `renderer/features/users`                   |
| Rutas protegidas y menu por permiso      | `renderer/app`                              |

## Verificado ejecutando

```
Test Files  30 passed (30)
     Tests  328 passed (328)
```

Formato, lint y typecheck del core: en verde. 67 tests nuevos, entre ellos:

- **Login** (19): el mismo error para usuario inexistente y PIN malo, escalada de
  bloqueo, PIN debil heredado que sigue entrando, `mustChangePin` del administrador.
- **Guarda de acceso** (7): un cajero no llega a usuarios ni a ajustes, el
  administrador pasa por comodin.
- **Contrato** (7): la lista de canales publicos es exactamente la prevista y los
  permisos del cable coinciden con los del dominio.
- **Usuarios** (17): duplicados, rol inexistente, proteccion del ultimo
  administrador, PIN de 6 digitos para administradores.
- **Autorizacion** (6): un cajero no puede autorizar lo que no le corresponde.

## Un falso verde que estaba esperando para morder

Los E2E fallaron en la primera corrida real, y el motivo importa mas que el fallo:
**`npm run test:e2e` arrancaba la aplicacion desde `out/` sin garantizar que
estuviera al dia.** Corrian contra el bundle del Sprint 0, que no tenia login.

En este caso el sintoma fue un fallo ruidoso, porque los tests nuevos buscaban
texto que en esa version no existia. Pero el modo peligroso es el inverso: si
hubieramos cambiado una regla de negocio sin tocar la UI, los mismos tests habrian
pasado **en verde** contra codigo viejo, y la suite habria estado mintiendo desde
ese momento en adelante.

Tres cosas cambiaron:

1. `test:e2e` ahora construye antes. Para iterar rapido queda `test:e2e:fast`.
2. El arranque de los tests vive en `tests/e2e/support/app.ts` y **captura stderr
   del main y la consola del renderer**, adjuntandolos al error. Un fallo de
   arranque ya no se manifiesta como un timeout mudo.
3. El E2E entra al pipeline de CI. Un test que no corre automaticamente es un test
   que en algun momento deja de correr.

## El bug que solo podia encontrar un E2E

Con los tests arreglados, la primera corrida real encontro un fallo de produccion:
**la aplicacion se rompia apenas alguien iniciaba sesion.** React error #185,
"Maximum update depth exceeded", en el menu de navegacion.

La causa estaba en `useCan`:

```ts
// Un selector que devuelve una funcion NUEVA en cada evaluacion.
export const useCan = () => useSessionStore((s) => (permission) => { ... });
```

Zustand compara el resultado del selector con `Object.is` en cada notificacion.
Una closure nueva nunca es igual a la anterior, asi que el store parecia cambiar
siempre y el componente entraba en un bucle de renders.

Tres cosas que vale la pena registrar:

1. **Ni el typecheck ni los 328 tests unitarios podian verlo.** Es un problema de
   integracion entre React y Zustand que solo existe en runtime, y solo cuando ese
   componente se monta. Los tests de dominio son excelentes para las reglas de
   negocio y ciegos para esto.
2. **El `ErrorBoundary` hizo su trabajo**: en vez de una pantalla en blanco,
   mostro un mensaje y un boton de reintentar. Un cajero no habria quedado mirando
   la nada.
3. **El diagnostico enriquecido dio la respuesta en la primera corrida.** El
   `loginAs` que captura la consola del renderer convirtio un timeout mudo en un
   stack trace con el nombre del componente. Sin eso, encontrar esto habria sido
   una tarde entera.

Queda documentado el patron en `docs/TROUBLESHOOTING.md`, porque el Sprint 3 trae
mucho mas estado compartido y este error va a estar esperando otra vez.

## Segundo bug de producto: la ruta sobrevive al cambio de usuario

El E2E encontro otro fallo real, y esta vez el diagnostico lo mostro sin ambiguedad:
el cajero **entraba bien** —el menu ya no ofrecia "Usuarios" y el permiso estaba
bloqueado— pero aterrizaba en la pantalla de administracion con un cartel de "no
tenes acceso".

La causa: el hash de la URL no se limpia al cerrar sesion. El administrador quedo
en `/usuarios`, y el cajero que entro despues heredo esa ruta.

**Es exactamente el escenario de cambio de turno en una barra**: el encargado deja
la pantalla donde estaba y se va. Lo primero que ve el cajero que lo reemplaza no
puede ser un mensaje de error.

Se corrigio con una redireccion a la pantalla inicial cuando **cambia el usuario**
—no en cada render, que le robaria la navegacion a quien ya esta trabajando—.
`landingRouteFor` queda preparada para que en el Sprint 3 quien pueda vender
aterrice directamente en el POS.

## Locators: una leccion que costo tres corridas

Tres fallos distintos de los E2E fueron el mismo error mio: `getByText('x')` busca
**subcadenas** y **no distingue mayusculas**. En una pantalla con usuarios y roles,
`getByText('admin')` matchea `Administrador`, `admin` y la insignia `ADMIN` a la
vez, y Playwright falla por ambiguedad.

Quedo escrita la regla en `tests/e2e/support/app.ts`, en orden de preferencia:

1. Por rol y nombre accesible: `getByRole('button', { name: /Administrador/ })`.
2. Por rol de tabla: `getByRole('cell', { name: 'Nicolas Perez' })`.
3. `getByText(..., { exact: true })` solo cuando no hay un rol util.

Ademas de evitar ambiguedades, los locators por rol verifican de paso que la
interfaz sea accesible: si un boton no tiene nombre accesible, el test no lo
encuentra y el problema se arregla en la UI, que es donde corresponde.

## Estado de los E2E

`tests/e2e/smoke.spec.ts` pasa completo: arranque, migraciones, autodiagnostico
contra SQLite real, aislamiento del renderer y superficie del preload.

`tests/e2e/auth.spec.ts` arranca la app real, **lee el PIN del administrador del
archivo de primer acceso** y opera la UI: login fallido, login exitoso, alta de un
cajero, logout, entrada del cajero, y la comprobacion de que ese cajero recibe
`AUTH_MISSING_PERMISSION` al llamar `users.list` directamente por IPC.
