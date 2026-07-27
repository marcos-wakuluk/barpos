# BarPOS — Sistema de Licencias Offline

## 0. Honestidad técnica primero

**Ningún esquema de licencias del lado del cliente es inviolable.** El código corre en la
máquina del atacante; con suficiente tiempo, se rompe. Cualquiera que venda lo contrario
está mintiendo.

El objetivo real y alcanzable es:

1. Que el uso casual no autorizado sea **imposible** (copiar la carpeta a otra PC no funciona).
2. Que vulnerarlo requiera **habilidad de ingeniería inversa**, no un tutorial de YouTube.
3. Que romperlo cueste **más** que pagar la licencia.
4. Que el sistema **nunca** deje al cliente legítimo sin poder vender.

Ese último punto es el más importante y el que más productos arruinan. **Una licencia que
falla y frena una barra en plena noche destruye más valor que diez copias piratas.** Todo el
diseño que sigue está sesgado hacia la disponibilidad.

---

## 1. Arquitectura del esquema

Criptografía asimétrica **Ed25519**:

- La **clave privada** vive únicamente en el servidor de licencias del vendedor. Jamás se
  distribuye. Jamás toca el repositorio.
- La **clave pública** va embebida en el binario. Sólo puede _verificar_, no puede _emitir_.

Consecuencia central: **aunque alguien decompile la app completa, no puede generar licencias
válidas.** Sólo puede intentar saltear la verificación — lo que es un ataque distinto y
mitigable con ofuscación y verificación redundante.

Se descarta explícitamente el esquema de "algoritmo de key-gen simétrico" (típico
`hash(nombre+semilla)`): una sola decompilación produce un keygen público y se acabó el negocio.

---

## 2. Machine ID

Huella de hardware estable. Debe tolerar cambios menores (un pendrive, una actualización de
Windows) sin invalidarse.

```
Factores (Windows):
  1. MachineGuid   → HKLM\SOFTWARE\Microsoft\Cryptography     [peso 3]
  2. UUID de placa → Win32_ComputerSystemProduct.UUID          [peso 3]
  3. Serial de disco del sistema                               [peso 2]
  4. Nombre del procesador + cantidad de núcleos               [peso 1]
  5. MAC del primer adaptador físico (excluyendo virtuales)    [peso 1]

MachineId = base32( SHA-256( f1 | f2 | f3 | f4 | f5 | pepper ) )[:20]
            → formato "XXXX-XXXX-XXXX-XXXX-XXXX" (legible por teléfono)
```

**Tolerancia por coincidencia ponderada.** Se almacenan los hashes individuales de cada
factor. En cada validación se recalculan y se suma el peso de los coincidentes:

| Puntaje (sobre 10) | Acción                                                              |
| ------------------ | ------------------------------------------------------------------- |
| ≥ 7                | Válido. Se re-ancla la huella silenciosamente                       |
| 4–6                | Válido con advertencia. Se registra en auditoría. Se avisa al admin |
| < 4                | Se considera otra máquina. Requiere reactivación                    |

Esto resuelve el problema real: cambiar un disco no debe dejar al cliente sin sistema un
sábado a la noche.

---

## 3. Formato del archivo de licencia

`license.dat` en `%APPDATA%/BarPOS/`. Estructura: `base64(payload).base64(firma)`.

```json
{
  "v": 1,
  "licenseId": "01927f3a-...",
  "licenseKey": "BPOS-XXXXX-XXXXX-XXXXX-XXXXX",
  "customer": { "name": "Boliche X SRL", "taxId": "30-12345678-9" },
  "product": "BARPOS",
  "edition": "PRO",
  "features": ["reports.advanced", "multi_device", "backup.cloud"],
  "limits": { "devices": 3, "users": 10, "sites": 1 },
  "machineIds": ["A1B2-C3D4-E5F6-G7H8-J9K0"],
  "issuedAt": "2026-07-27T00:00:00Z",
  "expiresAt": null,
  "graceDays": 14,
  "nonce": "b7f3a1c8..."
}
```

- `edition` + `features` habilitan un modelo comercial escalonado sin cambiar el binario.
- `expiresAt: null` = licencia perpetua. Con fecha = suscripción.
- `machineIds` como array habilita licencias multi-puesto en un solo archivo.

---

## 4. Activación

### 4.1 Online (camino feliz, ~10 segundos)

```
App                                        Servidor de licencias
 │ POST /activate                                    │
 │   { licenseKey, machineId, fingerprint, appVer }  │
 │ ─────────────────────────────────────────────────▶│
 │                                    valida clave   │
 │                                    ¿cupo libre?   │
 │                                    firma Ed25519  │
 │◀───────────────────────────────────────────────── │
 │   { payload, signature }                          │
 │ verifica firma · verifica machineId · persiste    │
```

### 4.2 Offline (imprescindible — muchos boliches no tienen red en la caja)

```
1. La app muestra el MachineId y genera un "código de solicitud"
   (payload comprimido + checksum, ~40 caracteres en 5 grupos).
2. El cliente lo dicta por teléfono o lo manda por WhatsApp.
3. El vendedor lo pega en el portal y obtiene un archivo `license.dat`.
4. El cliente lo copia a un pendrive y lo carga con "Activar desde archivo".
5. Validación 100% local contra la clave pública embebida.
```

Este flujo es un **requisito comercial**, no una comodidad: sin él, hay clientes que no se
pueden instalar.

### 4.3 Desactivación / traslado

"Desactivar esta PC" libera el cupo contra el servidor y borra el estado local. Offline, el
soporte puede emitir un token de revocación. **Sin traslado no hay soporte viable**: las PC
de boliche se rompen y se reemplazan seguido.

---

## 5. Validación en runtime

**En cada arranque** (bloqueante, < 100 ms):

```
1. Leer license.dat · verificar firma Ed25519 contra la clave pública embebida.
2. Verificar que el MachineId actual coincide (con tolerancia ponderada, §2).
3. Verificar expiración contra el "reloj monótono" (§6).
4. Verificar consistencia con LicenseState en la base (detección de tampering).
5. Cargar las features habilitadas en memoria.
```

**Durante la operación:**

- Un middleware IPC (`licenseGuard`) verifica el estado en memoria en cada mutación. Barato.
- Cada 30 minutos, una re-verificación completa de la firma en background.
- La verificación está **duplicada e inlineada** en tres puntos distintos del arranque, con
  distinta forma. Parchear uno no alcanza. Es defensa en profundidad, no seguridad real —
  pero eleva el costo del ataque, que es exactamente el objetivo del §0.

---

## 6. Anti-manipulación del reloj

El ataque más obvio contra una licencia con vencimiento es atrasar el reloj del sistema.

**Ancla monótona:** en cada arranque y cada 15 minutos se persiste `lastKnownTime`, firmado
con una clave derivada del MachineId (HMAC). Si al arrancar `now < lastKnownTime - 24 h`:

```
→ Se registra el evento como sospechoso.
→ Se muestra una advertencia visible al admin.
→ Se sigue permitiendo operar (¡nunca se frena la barra por esto!).
→ Si se acumulan 3 eventos, se exige reconexión online en los próximos 7 días.
```

La escalada es gradual y siempre deja vender. Un boliche con la hora mal configurada por
error existe; frenarlo sería un desastre de soporte.

---

## 7. Detección de manipulación

| Vector                         | Detección                                    | Respuesta                        |
| ------------------------------ | -------------------------------------------- | -------------------------------- |
| Borrar `license.dat`           | Falta el archivo                             | Pantalla de activación           |
| Copiar la carpeta a otra PC    | `machineId` no coincide                      | Reactivación requerida           |
| Editar el payload              | Firma inválida                               | Licencia rechazada               |
| Editar `LicenseState` en la DB | HMAC de fila inconsistente                   | Flag de tampering + revalidación |
| Reemplazar el `.asar`          | Hash de integridad de los assets al arranque | Advertencia + log                |
| Parchear el verificador        | Verificación redundante en 3 puntos          | Eleva el costo del ataque        |
| Retroceder el reloj            | Ancla monótona (§6)                          | Escalada gradual                 |

El registro de `tamperFlags` es tan valioso como el bloqueo: permite al vendedor detectar
patrones de abuso entre sus propios clientes.

---

## 8. Política de degradación (lo más importante del documento)

> **BarPOS nunca deja de vender por un problema de licencia.**

| Estado                           | Qué pasa                                                                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Licencia válida                  | Todo funciona                                                                                                                                          |
| Expirada, dentro de `graceDays`  | Todo funciona + banner amarillo con días restantes                                                                                                     |
| Expirada, pasada la gracia       | **Modo restringido:** se puede seguir vendiendo y cerrar caja. Se bloquean reportes, edición de catálogo y gestión de usuarios. Banner rojo permanente |
| Sin licencia (instalación nueva) | Modo DEMO: 30 días o 500 ventas, lo que ocurra primero                                                                                                 |
| Tampering detectado              | Se registra, se advierte. **No se bloquea automáticamente**                                                                                            |

Racional: un cliente al que se le venció la licencia sigue siendo un cliente. Bloquearlo un
sábado a las 2 AM garantiza que nunca renueve — y que hable mal del producto. Restringir lo
administrativo mientras se sigue pudiendo vender genera exactamente la presión correcta
sobre la persona correcta (el dueño, no el cajero).

---

## 9. Infraestructura del lado del vendedor (fuera del MVP, definida)

- **Servidor de licencias:** API mínima (Fastify + Postgres) con endpoints
  `/activate`, `/deactivate`, `/validate`, `/revoke`.
- **Portal de administración:** emisión, cupos por cliente, revocación, historial de
  activaciones, generación offline.
- **Custodia de la clave privada:** HSM o, como mínimo, KMS con acceso auditado. Si se filtra
  la privada, el esquema entero muere y hay que rotar la pública en una release nueva.
  Por eso se versiona el formato (`"v": 1`) y el binario soporta **dos claves públicas**
  simultáneas: permite rotar sin dejar a nadie afuera.

## 10. Alcance en el MVP

Se implementa el núcleo criptográfico completo (MachineId, verificación Ed25519, activación
por archivo, modo demo, degradación) porque **retrofitear licenciamiento sobre un producto ya
distribuido es carísimo**. El servidor de licencias y el portal quedan para la v1.0: hasta
entonces, las licencias se emiten con un CLI local del vendedor. Eso alcanza para los
primeros 20–30 clientes.
