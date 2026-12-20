# Convenciones del frontend

Este documento fija **un solo estilo** para todo el frontend. El código existente no lo cumple completo:
cada módulo se alinea cuando se revisa (ver "Migración" al final). El código nuevo lo cumple desde el
primer commit.

Si una regla no sirve para un caso concreto, se documenta la excepción en el código con el motivo, y se
actualiza este archivo si la excepción se repite.

## Stack

- React 19 + TypeScript + Vite.
- React Router v7 (data router, páginas con carga diferida desde `src/router/pages.ts`).
- TanStack React Query para el estado del servidor; zustand solo para estado de cliente global (sesión, tema).
- axios a través de `apiClient` (`src/api/axios.ts`).
- react-hook-form + zod para formularios.
- Tailwind CSS v4 con tokens de diseño; clases compartidas en `ui.ts`.
- Tests: Vitest + Testing Library + msw; Playwright para e2e (`scripts/e2e-docker.sh`).

## Organización: una carpeta por funcionalidad

```
src/
├── features/
│   └── reparaciones/
│       ├── api/            # queries y mutations de React Query
│       ├── components/     # componentes de presentación propios de la funcionalidad
│       ├── pages/          # páginas (contenedores) que el router carga
│       ├── schemas.ts      # esquemas zod de los formularios
│       └── types.ts        # tipos de la funcionalidad
├── components/             # UI compartida sin dominio (Modal, DataTable, Combobox, EmptyState...)
├── hooks/                  # hooks compartidos sin dominio (useListParams, useUrlSearchParams...)
├── api/                    # infraestructura: axios, queryClient, queryKeys, errores, paginación
├── router/  store/  utils/  layouts/
```

- Una funcionalidad importa de otra solo lo que esa exporta en su `index.ts`.
- `src/components` es solo UI genérica. Un modal de cobro va en `features/cobros/components`.
- Los tipos de una funcionalidad viven con ella, no en `src/types/index.ts`.

## Contenedor y presentación

- La **página** es el contenedor: lee la URL, llama a queries y mutations, decide la navegación.
- Los **componentes** de presentación reciben props y emiten eventos. No llaman a la API ni leen la URL.
- Un archivo que pasa de ~300 líneas se divide. Una página no arma formularios largos inline: los delega en
  un componente.

## Datos del servidor

- Toda llamada pasa por `apiClient`. Las páginas y componentes nunca usan axios directo.
- Cada endpoint tiene su hook en `features/<x>/api` (`useReparacionesQuery`, `useCrearReparacionMutation`).
  Nada de `useQuery` directo en una página.
- Las query keys salen de `src/api/queryKeys.ts`. Nunca un literal suelto.
- Las mutations invalidan o actualizan las keys afectadas en un solo lugar: el hook de la mutation.
- Los errores se interpretan por el `code` del `ApiError` del backend, con los helpers de `src/api/errors.ts`.

## Formularios

- react-hook-form + zod, con el esquema en `schemas.ts`. Sin `useState` por campo.
- Los mensajes de validación van en español y coinciden con los del backend cuando la regla es la misma.
- Todo formulario editable usa `useUnsavedChangesGuard` para no perder cambios.

## Estado en la URL

- Filtros, orden, página y pestaña de una lista van en la URL con `useListParams`.
- Otro estado de URL usa `useUrlSearchParams`. Nunca `window.location` a mano.

## Estados de pantalla

- Cargando: `Loader` o esqueleto del mismo tamaño que el contenido.
- Error: `ErrorState` con reintento.
- Vacío: `EmptyState` con la acción que corresponde.
- Prohibidos los botones de reintento hechos a mano.

## Estilos y accesibilidad

- Clases de Tailwind y tokens. `style={{}}` solo para valores dinámicos (por ejemplo, un ancho calculado).
- Todo control tiene nombre accesible. Los diálogos usan `Modal` o `ConfirmDialog`, que ya manejan el foco.
- Los textos de la interfaz van en español rioplatense (voseo), como el resto de la app.
- Toda página de módulo tiene una explicación "¿Qué incluye?" junto al título (`PageToolbar` con `info`). Los textos
  de la mayoría están en `src/components/ModuleInfo.tsx`; un módulo nuevo agrega el suyo ahí. Son 2 a 4 oraciones
  cortas: qué lista, qué cuenta y qué no hace. No se deja esa explicación como texto fijo al lado de los controles.

## Nombres

- Componentes en `PascalCase.tsx`; hooks `useAlgo.ts`; tests al lado del archivo (`Algo.test.tsx`).
- El dominio se nombra en español (`Reparacion`, `Cobro`); los términos técnicos en inglés (`Query`,
  `Mutation`, `Modal`).

## Tests

- Cada componente o hook con lógica tiene su test al lado.
- Los tests prueban comportamiento visible (roles, textos), no detalles internos.
- Cada bug corregido deja un test que fallaba antes.
- Antes de pedir push: `npx tsc -b`, `npx eslint . --ignore-pattern 'release-validation.local/**'`,
  `npx vitest run`, `npm run build` y `scripts/e2e-docker.sh` completo en verde.

## Commits

- Conventional Commits, en inglés, sin atribución a IA.
- Una rama por trabajo; un commit es una unidad revisable con sus tests.

## Migración

Cada módulo se migra a `src/features/` cuando se revisa, en su propia rama. Estado:

| Módulo | Estado |
| --- | --- |
| Reparaciones, Clientes, Equipos | migrado |
| Presupuestos | pendiente |
| Cobros, Caja, Datos de cobro | pendiente |
| Inventario, Repuestos | pendiente |
| Usuarios | pendiente |
| Dashboard | pendiente |
| Seguimiento, Emails | pendiente |
| Auth, Registro, Sesión, Planes | pendiente |
| Cuenta, Fotos, Legales | pendiente |
