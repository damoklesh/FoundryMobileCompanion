# Mobile Companion para Foundry VTT (PF1)

Módulo mini-POC para usar Pathfinder 1e desde un teléfono sin crear un cliente, una API o un backend adicional. El jugador entra en la URL normal de Foundry con su usuario habitual y el módulo presenta una interfaz móvil centrada en el Actor asignado.

## Funcionalidad incluida

- Detección automática de pantalla móvil y ajuste cliente **Forzar modo móvil**.
- Personaje obtenido mediante `game.user.character`, respetando ownership de Foundry.
- Retrato, nombre, raza/clase/nivel, CA normal, HP actual/máximo y salvaciones PF1.
- Tiradas de Fortaleza, Reflejos y Voluntad mediante `ActorPF.rollSavingThrow()`.
- ChatMessage, roll mode, condiciones y notas gestionados por PF1, sin fórmulas reconstruidas.
- Feedback local mediante `RollResultOverlay`, con d20 natural, modificador y total, sin alterar el layout.
- Actualización de la pantalla mediante `updateActor`, sin polling ni copias persistidas.
- Reacción a la reasignación o eliminación del personaje del usuario.
- Pestaña Principal operativa y placeholders para Ataques, Inventario, Habilidades y Conjuros.
- UI responsive inspirada en la maqueta medieval, con soporte para safe areas y orientación horizontal.

Fuera del alcance actual: editar HP, mapa/canvas, movimiento, combate, ataques operativos, inventario operativo, habilidades, conjuros, aplicación nativa, REST, backend y WebSocket propio.

## Requisitos

- Foundry Virtual Tabletop v13.
- Pathfinder 1e (`pf1`) v11.11 o posterior compatible.
- Mundo creado con el sistema PF1.
- Para el POC móvil: Android con Chrome/Chromium. Foundry no ofrece soporte móvil oficial y Safari/iOS no se considera validado.

## Instalación manual paso a paso

### 1. Localizar la carpeta de datos de Foundry

1. Abre Foundry y permanece en la pantalla **Setup**.
2. Entra en **Configuration**.
3. Localiza el valor **User Data Path**.
4. Cierra Foundry antes de copiar el módulo.

Dentro de esa ruta debe existir una carpeta `Data`. La ubicación final del módulo será:

```text
<User Data Path>/Data/modules/mobile-companion/
```

### 2. Copiar el módulo

1. Crea `Data/modules` si todavía no existe.
2. Copia este proyecto dentro de `Data/modules`.
3. Renombra la carpeta copiada exactamente como `mobile-companion`.
4. Comprueba que `module.json` está directamente dentro de esa carpeta y no en otra carpeta anidada.

La estructura mínima debe quedar así:

```text
Data/
└── modules/
    └── mobile-companion/
        ├── module.json
        ├── scripts/
        ├── styles/
        ├── templates/
        └── lang/
```

En Windows, un ejemplo habitual es:

```text
%LOCALAPPDATA%/FoundryVTT/Data/modules/mobile-companion/module.json
```

La ruta real configurada en **User Data Path** siempre tiene prioridad sobre este ejemplo.

### 3. Comprobar Foundry y PF1

1. Inicia Foundry v13.
2. En **Game Systems**, instala o actualiza **Pathfinder 1**.
3. Confirma que la versión instalada es 11.11 o posterior y compatible con Foundry v13.
4. Crea un mundo PF1 o abre el mundo PF1 existente.

### 4. Activar Mobile Companion

1. Entra al mundo como GM.
2. Abre **Game Settings** en la barra lateral derecha.
3. Selecciona **Manage Modules**.
4. Marca **Mobile Companion**.
5. Pulsa **Save Module Settings** y deja que Foundry recargue el mundo.

Si el módulo no aparece, revisa que la carpeta se llame `mobile-companion`, que no haya una carpeta duplicada y que `module.json` sea accesible en la ruta indicada arriba.

### 5. Asignar un personaje al jugador

1. Crea o importa el Actor PF1 del jugador.
2. Abre la configuración de permisos del Actor y concede al usuario nivel **Owner**.
3. En la lista de jugadores, abre la configuración del usuario.
4. Selecciona ese Actor en el campo **Character** o **Personaje asignado**.
5. Guarda los cambios.

Mobile Companion nunca busca otro Actor ni eleva permisos: utiliza exclusivamente el personaje asignado en `game.user.character`.

### 6. Entrar desde el móvil

1. Abre en Android/Chrome la misma URL remota que utilizas para Foundry.
2. Selecciona el mundo e inicia sesión con el usuario del jugador.
3. Cuando el mundo termine de cargar, Mobile Companion se abrirá automáticamente si detecta una pantalla táctil estrecha.
4. Comprueba nombre, retrato, CA, vida y las tres salvaciones.
5. Toca cada salvación y comprueba que el overlay temporal muestra el d20 natural, el modificador y el total.
6. Verifica desde otro cliente que la misma tirada aparece en el chat normal de Foundry.

El acceso remoto, HTTPS, certificados y red deben estar configurados previamente para Foundry; este módulo no abre puertos ni crea endpoints.

### 7. Probar desde un ordenador

1. Entra al mundo con un usuario que tenga personaje asignado.
2. Abre **Game Settings → Configure Settings → Module Settings**.
3. Activa **Forzar modo móvil**.
4. La pantalla Mobile Companion aparecerá aunque el viewport no sea móvil.
5. En un dispositivo con ratón aparece un pequeño botón de pantalla en la esquina superior derecha para desactivar el modo forzado.

## Actualización del módulo

1. Cierra Foundry.
2. Conserva la carpeta `Data/modules/mobile-companion` como destino.
3. Sustituye sus archivos por los de la nueva versión, evitando dejar archivos obsoletos.
4. Inicia Foundry y confirma la versión mostrada en **Manage Modules**.
5. Fuerza una recarga del navegador si todavía se sirve CSS antiguo.

El módulo no almacena datos propios del personaje, por lo que actualizar sus archivos no modifica Actors ni el mundo.

## Validación para desarrollo

```powershell
npm run check
```

La validación comprueba el manifiesto, ejecuta los unitarios y después los recorridos críticos y comparaciones visuales con Playwright.

Comandos disponibles:

```powershell
# Unitarios y contratos de código, sin navegador
npm run test:unit

# Recorridos críticos en Chromium móvil portrait y landscape
npm run test:e2e

# Suite completa: manifiesto, unitarios y Playwright
npm run check

# Regenerar las capturas únicamente tras revisar un cambio visual intencionado
npm run test:e2e:update

# Abrir el informe HTML de la última ejecución
npm run test:e2e:report
```

Playwright inicia automáticamente el servidor local de `dev/preview.html`. El preview acepta `naturalRoll` y `duration` como parámetros de prueba, por ejemplo:

```text
http://127.0.0.1:4173/dev/preview.html?naturalRoll=14&duration=5000
```

Las capturas de referencia versionadas cubren la pantalla principal y el overlay de Fortaleza en `390 × 844` y `844 × 390`. Las pruebas funcionales cubren las tres salvaciones, valores del resultado, desaparición automática, tiradas consecutivas, centrado, z-index, ausencia de bloqueo y ausencia de desplazamientos del layout.

Estas pruebas aíslan la UI y la frontera PF1, pero no sustituyen una comprobación final dentro de un mundo real: la creación efectiva del `ChatMessage` debe validarse con Foundry v13 y PF1 v11.11 antes de publicar una versión.

## Prueba funcional recomendada

1. Confirmar las rutas con un Actor real en PF1 v11.11.
2. Tirar `fort`, `ref` y `will` desde el móvil y comprobar sus ChatMessage.
3. Confirmar que cada salvación muestra el overlay correcto y que desaparece automáticamente sin mover la ficha.
4. Cambiar los HP desde el GM y verificar la actualización sin recarga manual.
5. Reasignar el personaje y verificar que la pantalla cambia de Actor.
6. Probar una sesión corta mediante el acceso remoto real de la mesa.

Si PF1 cambia su modelo interno, las rutas deben ajustarse únicamente en `scripts/pf1-adapter.mjs`. La aplicación y la plantilla no acceden directamente a `actor.system`.
