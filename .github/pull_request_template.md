## Que hace este PR?

<!-- Describí en 2-3 lineas que cambia y por que -->

## Issue relacionado

Closes #

## Tipo de cambio

- [ ] Feature nueva
- [ ] Bug fix
- [ ] Refactor / limpieza de codigo
- [ ] Cambio de configuracion o infra
- [ ] Docs

## Como probarlo

<!-- Pasos concretos para verificar que funciona -->

1.
2.
3.

## Checklist

### General
- [ ] El codigo compila sin errores
- [ ] No rompe funcionalidad existente

### Backend (si aplica)
- [ ] Los endpoints nuevos o modificados responden correctamente
- [ ] Las validaciones de entrada estan en su lugar
- [ ] No hay logica de negocio en los controllers (va en services)
- [ ] Sin `System.out.println` de debug que no deberian estar

### Frontend (si aplica)
- [ ] Pasa `pnpm lint` sin errores
- [ ] Pasa `pnpm typecheck` sin errores
- [ ] Los estados de carga y error estan manejados
- [ ] La UI se ve bien en mobile y desktop

### Deploy
- [ ] Las variables de entorno necesarias estan documentadas (NO commiteadas)
- [ ] Si hay cambios en el schema, la migracion esta incluida
