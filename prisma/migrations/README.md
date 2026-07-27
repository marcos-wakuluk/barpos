# Migraciones

Cada carpeta es una migracion inmutable. **Nunca** se edita una migracion ya aplicada:
el migrador guarda su checksum SHA-256 y aborta el arranque si detecta un cambio
(`MIGRATION_CHECKSUM_MISMATCH`). Para corregir algo, se crea una migracion nueva.

## Flujo de trabajo

```bash
# 1. Editar prisma/schema.prisma
# 2. Generar la migracion, regenerar el cliente y re-embeber el SQL:
npm run db:migrate
```

`db:migrate` encadena `prisma migrate dev` + `prisma generate` + `db:embed`. El ultimo paso
vuelca el SQL a `src/core/shared/infrastructure/prisma/migrations.generated.ts`, que **si**
se versiona: es lo que viaja dentro del binario. El cliente empaquetado no puede leer esta
carpeta porque queda dentro del `app.asar`, que no es un filesystem real.

## Nota sobre la migracion inicial

`20260727000000_init` se escribio derivandola del schema sin usar el CLI de Prisma (no habia
acceso a los binarios de `binaries.prisma.sh` en el entorno donde se genero). Su correccion
esta verificada por `schema.spec.ts`, que la aplica contra SQLite real y comprueba tablas,
columnas, indices y claves foraneas.

La primera vez que se corra `npm run db:migrate` en una maquina con internet, Prisma va a
comparar esta migracion contra el schema. Si detecta alguna diferencia menor, generara una
migracion correctiva: **revisala y aceptala**, es el comportamiento esperado.
