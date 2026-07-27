# Problemas frecuentes

## `Error: Electron uninstall` al correr `npm run dev`

**Que pasa.** El paquete `electron` de npm **no contiene** el binario: lo descarga su propio
script de instalacion desde GitHub. Si esa descarga falla o se interrumpe, el paquete queda
instalado pero vacio, y `electron-vite` aborta con un mensaje que no explica la causa.

**Solucion.**

```bash
npm run electron:ensure
```

El guard verifica `node_modules/electron/path.txt` y el binario real; si falta, relanza la
descarga. Desde ahora `npm run dev` y `npm run setup` lo ejecutan solos.

**Si la descarga sigue fallando:**

```bash
# Detras de un proxy o firewall que bloquea github.com
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
npm run electron:ensure

# Cache corrupta
rm -rf ~/Library/Caches/electron ~/.cache/electron   # macOS / Linux
npm run electron:ensure

# Instalacion hecha con --ignore-scripts
npm rebuild electron
```

---

## `Cannot find module ... prisma/generated/client`

El cliente de Prisma se genera y **no se versiona** (ADR-017).

```bash
npx prisma generate
```

---

## `MIGRATION_CHECKSUM_MISMATCH` al arrancar

Se edito una migracion que ya estaba aplicada. Las migraciones son inmutables: el migrador
guarda su checksum SHA-256 y aborta antes de tocar los datos, a proposito.

- **En desarrollo:** `npm run db:reset` (borra la base local).
- **En un cliente:** nunca se edita una migracion aplicada. Se crea una nueva que corrija.

---

## El modulo nativo no carga (`NODE_MODULE_VERSION` no coincide)

`better-sqlite3` esta compilado para Node, no para el ABI de Electron.

```bash
npx electron-builder install-app-deps
```

En un Mac con Apple Silicon, verifica que la arquitectura coincida:

```bash
npm run doctor    # imprime plataforma, arquitectura y version de Node
```

Si `doctor` dice `arm64` pero `install-app-deps` reporta `arch=x64`, estas corriendo Node
bajo Rosetta. Instala un Node nativo arm64 y reinstala las dependencias.

---

## `20 high severity vulnerabilities` en `npm install`

Vienen de dependencias transitivas de `electron-builder` (`app-builder-lib` arrastra `glob@7`
e `inflight`). **No llegan al binario que se distribuye:** son herramientas de build que
corren solo en la maquina de desarrollo.

No corras `npm audit fix --force`: rompe versiones fijadas a proposito. Se revisan al
actualizar `electron-builder`, y se auditan de verdad antes de la v1.0.

---

## `TS2375` al pasar props opcionales a un componente

```
Type '{ ff: "monospace" | undefined; }' is not assignable to type 'TextProps'
with 'exactOptionalPropertyTypes: true'
```

`exactOptionalPropertyTypes` distingue entre **no pasar** una prop y **pasarla con valor
`undefined`**. Un ternario que devuelve `undefined` cae en el segundo caso, que la mayoria de
las librerias de UI no declara.

Dos formas de resolverlo, en orden de preferencia:

```tsx
// 1. Dar el valor por defecto explicito. Mas legible.
<Text ff={esMono ? 'monospace' : 'text'} />

// 2. Omitir la prop con spread condicional, cuando no hay default razonable.
<Text {...(esMono ? { ff: 'monospace' as const } : {})} />
```

La bandera **no se relaja**: distinguir "ausente" de "undefined" atrapa bugs reales en el
modelo de datos, que es donde mas duelen.

---

## Los E2E fallan con timeout esperando la pantalla de login

Playwright arranca la aplicacion **empaquetada**, desde `out/`. Si ese directorio
quedo de una version anterior, los tests corren contra un bundle viejo: el sintoma
es un timeout esperando un texto que en esa version no existia.

Por eso `npm run test:e2e` construye antes. Si necesitas iterar rapido sobre los
tests sin reconstruir:

```bash
npm run build          # una vez
npm run test:e2e:fast  # las que hagan falta
```

Si el timeout persiste con `out/` al dia, el arranque esta fallando. El helper
`tests/e2e/support/app.ts` captura stderr del proceso principal y la consola del
renderer, y los adjunta al mensaje de error: ahi va a estar la causa.

---

## Pantalla con "Algo se rompio" y React error #185

`#185` es "Maximum update depth exceeded": un bucle infinito de renders. Con
Zustand la causa casi siempre es la misma.

**Un selector debe devolver una referencia estable.** Zustand compara el
resultado con `Object.is` en cada notificacion del store; si el selector
construye un valor nuevo cada vez —una funcion, un objeto literal, un array—
siempre parece distinto y el componente se re-renderiza sin fin.

```ts
// MAL: devuelve una funcion nueva en cada evaluacion
const useCan = () => useSessionStore((s) => (permission) => s.session?.permissions.includes(permission));

// MAL: objeto literal nuevo en cada evaluacion
const useUser = () => useSessionStore((s) => ({ name: s.session?.fullName }));

// BIEN: se selecciona un valor estable y se deriva aparte
const useCan = () => {
  const session = useSessionStore((s) => s.session);
  return useCallback((permission: string) => /* ... */, [session]);
};
```

El sintoma aparece **solo en runtime y solo cuando ese componente se monta**: ni
el typecheck ni los tests unitarios lo ven. Lo detectan los E2E, por eso corren
en CI.

---

## El commit falla: "File ignored because of a matching ignore pattern"

```
✖ eslint --fix --max-warnings 0:
  src/.../migrations.generated.ts
    0:0  warning  File ignored because of a matching ignore pattern
  ESLint found too many warnings (maximum: 0).
```

`npm run lint` pasa, pero el hook de pre-commit falla. La diferencia esta en como
se invoca ESLint:

- `npm run lint` corre `eslint .` y **descubre** los archivos, saltando los
  ignorados en silencio.
- lint-staged le pasa **la lista explicita** de archivos staged. Cuando uno de
  ellos esta en `ignores`, ESLint avisa en vez de ignorarlo callado, y
  `--max-warnings 0` convierte ese aviso en error.

Resuelto con `--no-warn-ignored` en la configuracion de `lint-staged`. El archivo
que lo disparaba es `migrations.generated.ts`, que **si se versiona** —viaja dentro
del binario— pero lo escribe un script y no tiene sentido lintearlo.
