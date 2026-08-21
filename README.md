# Mobile Companion para Foundry VTT (PF1)

Módulo mini-POC para usar Pathfinder 1e desde un teléfono sin crear un cliente, una API o un backend adicional. El jugador entra en la URL normal de Foundry con su usuario habitual y el módulo presenta una interfaz móvil centrada en el Actor asignado.

## Funcionalidad incluida

- Detección automática de pantalla móvil y ajuste cliente **Forzar modo móvil**.
- Modo ligero automático por navegador: al entrar en modo móvil activa `core.noCanvas`, evita cargar el renderer WebGL y realiza una única recarga controlada.
- Modo inmersivo mediante `MobileUiIsolationService`: oculta sidebar, controles, navegación, hotbar, chat nativo, lista de jugadores y pausa mientras Mobile Companion está activo, y los restaura al volver a escritorio.
- Personaje obtenido mediante `game.user.character`, respetando ownership de Foundry.
- Retrato, nombre, raza/clase/nivel, CA normal, HP actual/máximo y salvaciones PF1.
- Edición táctil de la vida desde Principal mediante un diálogo móvil; actualiza el valor real de `system.attributes.hp.value` y admite puntos de golpe negativos.
- Estados activos del Actor distribuidos junto al retrato, con nombre e icono resueltos desde la configuración de estados de PF1.
- Tiradas de Fortaleza, Reflejos y Voluntad mediante `ActorPF.rollSavingThrow()`.
- ChatMessage, roll mode, condiciones y notas gestionados por PF1, sin fórmulas reconstruidas.
- Feedback local mediante `RollResultOverlay`, con d20 natural, modificador y total, sin alterar el layout; los 20 naturales y las pifias reciben tratamientos visuales crítico y rojo diferenciados.
- Actualización de la pantalla mediante hooks de Foundry, sin polling ni copias del Actor.
- Reacción a la reasignación o eliminación del personaje del usuario.
- Siete vistas operativas: Principal, Mapa, Ataques, Inventario, Habilidades, Conjuros y Chat.
- Mapa táctico abstracto 9×9 basado exclusivamente en `Scene`, `TokenDocument` y la configuración del grid, compatible con `core.noCanvas`.
- Localización del token propio mediante coordenadas humanas (`E9`), aliados Friendly o asignados a jugadores y, con Canvas activo, enemigos/neutrales que Foundry marca realmente visibles.
- Movimiento del token propio con selección de destino, previsualización de distancia y confirmación mediante `TokenDocument.move()`.
- Sincronización del mapa mediante hooks documentales de escenas y tokens, sin polling ni `canvasReady`.
- Fondo estático opcional, desactivado por defecto y controlado por el GM mediante **Permitir arte de mapa en Mobile Companion**.
- Habilidades estándar y subhabilidades dinámicas mediante `actor.allSkills`, `getSkillInfo()` y `rollSkill()`.
- Spellbooks reales, espacios, disponibilidad y lanzamiento mediante `ItemSpellPF.use()`.
- Botón **Lanzar** explícito en cada conjuro disponible, con bloqueo visual mientras PF1 resuelve la acción.
- Ataques cuerpo a cuerpo y a distancia descubiertos desde `item.system.actions`; cada fila conserva los `itemId`/`actionId` reales y abre el diálogo nativo de PF1 mediante `ItemPF.use({ actionId, chatMessage: true, skipDialog: false })`.
- Inventario físico, carga, moneda, contenedores y uso explícito de consumibles; una fila normal nunca cambia el estado equipado.
- Chat reciente de solo lectura, con filtros y protección de `visible` e `isContentVisible`; las cards de ataque PF1 se reducen a filas legibles de ataque/daño usando primero `message.system.rolls.attacks` y, por compatibilidad, sus rolls inline.
- Favoritos por usuario y Actor para habilidades, conjuros y ataques.
- `ActionFeedbackOverlay` para acciones que no producen una única tirada d20 extraíble.
- Los ataques del personaje móvil reutilizan `RollResultOverlay`: el d20 natural, modificador y total se extraen de la card oficial creada por PF1, sin reconstruir la tirada.
- Descanso completo con confirmación mediante `ActorPF.performRest({ verbose: true })`.
- Tirada de iniciativa desde Principal mediante `ActorPF.rollInitiative({ createCombatants: true, skipDialog: true })`; PF1 conserva la creación del combatiente, el tracker y el ChatMessage.
- Constructor de tiradas libres con d4, d6, d8, d10, d12, d20 y d100, cantidades y modificador. Evalúa con `Roll` y publica con `Roll.toMessage()`.
- El constructor de dados es deliberadamente efímero: no guarda presets, fórmulas ni la última selección y vuelve a `1d20` al abrirse.
- Integración opcional y aislada con **Dice So Nice**: el `ChatMessage` contiene la misma `Roll` genérica ya evaluada y Dice So Nice la anima una sola vez; si el módulo no está activo o falla, ChatMessage y overlay continúan normalmente.
- **Shake to Roll** experimental: activación explícita por sesión, permiso de movimiento, `1d20` único, vibración opcional, estados READY/ROLLING/COOLDOWN y suspensión al ocultar la página.
- Arranque independiente de `canvasReady`: ficha, habilidades, conjuros, ataques, inventario y chat consumen documentos y APIs de Foundry/PF1.
- Estados vacíos, feedback de ejecución, protección de doble toque y soporte para `prefers-reduced-motion`.
- Duración del feedback configurable por cliente entre 1 y 5 segundos.
- UI responsive inspirada en la maqueta medieval, con soporte para safe areas y orientación horizontal.

Fuera del alcance actual: editar equipamiento, render WebGL propio del mapa, percepción completa de enemigos/fog/visión con `noCanvas`, grids hexagonales, reglas avanzadas de movimiento, gestión avanzada del combate, presets de dados, envío/edición de chat, aplicación nativa, REST, backend y WebSocket propio.

## Requisitos

- Foundry Virtual Tabletop v13.
- Pathfinder 1e (`pf1`) v11.11 o posterior compatible.
- Mundo creado con el sistema PF1.
- Para el POC móvil: Android con Chrome/Chromium. Foundry no ofrece soporte móvil oficial y Safari/iOS no se considera validado.
- Para sensores: acceso mediante HTTPS y un navegador/dispositivo que exponga `DeviceMotionEvent`.
- Opcional: una versión de `dice-so-nice` compatible con Foundry v13. Mobile Companion funciona sin ella.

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

### Privacidad del mapa táctico

El mapa construye su modelo desde los `TokenDocument` de la escena, pero aplica `TacticalVisibilityPolicy` antes de entregar ningún token a la vista. El token propio siempre aparece. Los personajes asignados a jugadores y los tokens Friendly se clasifican como aliados sin exigir permiso `OBSERVER` sobre su Actor. Los tokens `hidden` de un jugador normal quedan completamente fuera del modelo; no se ocultan mediante CSS.

Con Canvas preparado, aliados, enemigos y neutrales se incluyen únicamente cuando `Token.object.visible` contiene el resultado positivo de percepción calculado por Foundry; una criatura invisible con resultado `false` desaparece. Con `core.noCanvas`, los aliados no ocultos ni invisibles siguen disponibles, pero enemigos y neutrales permanecen deliberadamente desactivados: sin el subsistema de percepción no hay una respuesta fiable para LOS, paredes, oscuridad, rango y modos de detección. No se infieren sentidos a partir de nombres de conjuros o dotes. Los cambios de token, escena y `ActiveEffect` actualizan el mapa mediante hooks, sin polling.

### Walls, puertas y obstáculos tácticos

Mobile Companion puede transformar los `WallDocument` de la escena en una capa SVG vectorial alineada con la cuadrícula. Distingue barreras sólidas, bloqueos solo de movimiento, bloqueos solo de visión, terrain walls y puertas abiertas, cerradas o bloqueadas. Solo procesa segmentos que intersectan el viewport táctico; nunca utiliza `canvas.walls` ni descarga el background para obtener geometría.

Esta función está desactivada por defecto. El GM debe activar **Permitir geometría táctica local** en los ajustes del módulo después de comprobar que las walls cercanas no revelan información sensible. Una puerta secreta nunca se identifica como puerta: llega a la vista como una barrera ordinaria sin tipo ni estado secreto. El setting y el clipping reducen el riesgo, pero no equivalen a fog/LOS real con `core.noCanvas`.

Las ilustraciones que no tengan una wall asociada —mesas pintadas, árboles, columnas dibujadas o decoraciones del background— no pueden detectarse automáticamente. Si una columna está delimitada mediante walls, sí aparecerá como barrera abstracta.

### 6. Entrar desde el móvil

1. Abre en Android/Chrome la misma URL remota que utilizas para Foundry.
2. Selecciona el mundo e inicia sesión con el usuario del jugador.
3. Cuando el mundo termine de cargar, Mobile Companion se abrirá automáticamente si detecta una pantalla táctil estrecha.
4. Comprueba nombre, retrato, CA, vida y las tres salvaciones.
5. Recorre las siete pestañas y prueba búsqueda, filtros y favoritos.
6. En **Mapa**, comprueba que el personaje aparece centrado, que solo se muestran aliados permitidos y que el mapa funciona con el canvas desactivado.
7. Pulsa **Mover**, selecciona una celda y confirma. Verifica desde el cliente del GM que Foundry ha sincronizado el movimiento del token propio.
8. Toca una salvación o habilidad y comprueba que el overlay temporal muestra el d20 natural, el modificador y el total.
9. Pulsa **Iniciativa** y confirma que PF1 añade o actualiza el personaje en el tracker de combate y publica su tirada.
10. Abre **Dados**, construye `1d20 + 2d4`, pulsa **Tirar** y comprueba el resultado local y el mensaje normal de Foundry. Al volver a abrirlo debe mostrar de nuevo `1d20`.
11. Pulsa **Shortbow**, **Rapier** o **Dagger**, elige **Single Attack** o **Full Attack** en el diálogo nativo de PF1 y verifica que ataque y daño se publican normalmente en chat. Los conjuros y consumibles también deben conservar su mensaje PF1.
12. Comprueba que la pestaña Chat solo muestra contenido que Foundry permite ver y que no ofrece controles de envío.
13. En Principal pulsa **Agitar → Activar**. Concede el permiso si el navegador lo solicita, agita claramente el teléfono y comprueba que se produce un único d20, ChatMessage y overlay.

El acceso remoto, HTTPS, certificados y red deben estar configurados previamente para Foundry; este módulo no abre puertos ni crea endpoints.

### 7. Probar desde un ordenador

1. Entra al mundo con un usuario que tenga personaje asignado.
2. Abre **Game Settings → Configure Settings → Module Settings**.
3. Activa **Forzar modo móvil**.
4. Mantén activado **Modo ligero móvil automático** para probar también `core.noCanvas`; la primera activación recarga la página una vez.
5. Ajusta **Duración del feedback (ms)** si deseas cambiar cuánto permanecen visibles los overlays.
6. **Activar dados 3D** controla la animación opcional de Dice So Nice; **Activar Shake to Roll** es la preferencia cliente, pero el sensor siempre requiere pulsar el botón de Principal durante la sesión.
7. El GM puede activar **Permitir arte de mapa en Mobile Companion** para utilizar la imagen estática de la escena. Déjalo desactivado si el mapa contiene información secreta.
8. El GM puede activar **Permitir geometría táctica local** para mostrar walls y puertas del viewport. Déjalo desactivado hasta revisar la privacidad de la escena.
9. La pantalla Mobile Companion aparecerá aunque el viewport no sea móvil.
10. En un dispositivo con ratón aparece un pequeño botón de pantalla en la esquina superior derecha para desactivar el modo forzado.

### Restaurar el canvas en este navegador

1. Abre **Game Settings → Configure Settings → Module Settings**.
2. Desmarca **Modo ligero móvil automático** y guarda los cambios.
3. Mobile Companion establece `core.noCanvas` a `false` y recarga la página una vez.

La preferencia es de alcance `client`: solo afecta al navegador actual. Mientras permanezca desmarcada, Mobile Companion no volverá a desactivar el canvas aunque se fuerce el modo móvil. Volver a marcarla reactiva el comportamiento automático.

### Spike manual: Dice So Nice y sensores

Esta prueba debe realizarse dentro del mundo real con la versión de Dice So Nice compatible con Foundry v13. Primero activa ambos módulos y prueba en consola usando exactamente una `Roll`:

```js
const roll = await new Roll("1d20").evaluate();
await game.dice3d.showForRoll(roll, game.user, true);
```

Repite la prueba con `game.settings.get("core", "noCanvas") === true`. Esta llamada directa solo valida la API gráfica; el flujo normal publica la `Roll` mediante `toMessage()` y deja que Dice So Nice intercepte ese único mensaje, evitando llamar también a `showForRoll()` y duplicar la animación. El resultado esperado es un único d20 3D sobre Mobile Companion, con el mismo resultado de `roll`, y la UI debe seguir siendo pulsable. Si falla específicamente sin Canvas, desactiva **Activar dados 3D**, conserva la tirada normal y registra versión de Foundry, Dice So Nice, navegador y error de consola.

Para Shake to Roll, usa la URL HTTPS real del servidor. Pulsa **Activar** desde Principal —el permiso no debe solicitarse al cargar—, concede acceso, prueba movimientos cotidianos y después un shake claro. Debe publicarse un único `1d20`; repeticiones durante ROLLING/COOLDOWN y eventos con la pestaña oculta deben ignorarse. El umbral `12 m/s²` es experimental y debe calibrarse en Android real.

## Actualización del módulo

1. Cierra Foundry.
2. Conserva la carpeta `Data/modules/mobile-companion` como destino.
3. Sustituye sus archivos por los de la nueva versión, evitando dejar archivos obsoletos.
4. Inicia Foundry y confirma la versión mostrada en **Manage Modules**.
5. Fuerza una recarga del navegador si todavía se sirve CSS antiguo.

El módulo no mantiene copias del personaje ni escribe rutas PF1 manualmente. Las modificaciones solo ocurren al ejecutar una acción explícita —lanzar, atacar, usar o descansar— y siempre se delegan en la API nativa de PF1. Los favoritos se guardan en el cliente, separados por usuario/navegador y Actor.

## Validación para desarrollo

Prepara el entorno una sola vez:

```powershell
npm install
npx playwright install chromium
```

Después ejecuta toda la validación:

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

Las capturas de referencia versionadas cubren las siete vistas y el constructor de dados en `390 × 844` y `844 × 390`. Las pruebas funcionales cubren navegación sin canvas, mapa táctico abstracto, privacidad de tokens, movimiento confirmado, activación y restauración del modo ligero, anti-bucle de recarga, búsqueda, estados vacíos, filtros, favoritos, spellbooks, habilidades con IDs compuestos, lanzamiento explícito, descanso, iniciativa, tiradas libres sin persistencia, Dice So Nice opcional, permiso/suspensión/cooldown de Shake to Roll, protección de doble pulsación, movimiento reducido, privacidad del chat, feedback temporal y ausencia de desplazamientos del layout.

## Integración continua

El workflow `.github/workflows/ci.yml` se ejecuta en cada push o pull request a `main` o `master`, y también puede iniciarse manualmente. Instala Node y Chromium, ejecuta `npm run check` y conserva el informe y los fallos de Playwright como artifacts de GitHub Actions.

Estas pruebas aíslan la UI y la frontera PF1, pero no sustituyen una comprobación final dentro de un mundo real: la creación efectiva del `ChatMessage` debe validarse con Foundry v13 y PF1 v11.11 antes de publicar una versión.

## Prueba funcional recomendada

1. Confirmar las rutas con un Actor real en PF1 v11.11.
2. Tirar `fort`, `ref`, `will` y una habilidad con subhabilidad; comprobar sus ChatMessage y overlays.
3. Lanzar un conjuro preparado y otro sin usos; comprobar consumo y comportamiento nativo de PF1.
4. Confirmar un descanso y comprobar la restauración de vida, spellbooks y usos diarios según PF1.
5. Tirar iniciativa con y sin un combate activo, y comprobar combatiente, tracker y ChatMessage nativos.
6. Construir `1d20 + 2d4`, cambiar el modificador, tirar y verificar que al reabrir el panel vuelve a `1d20`.
7. Ejecutar ataques `mwak` y `rwak`; comprobar que se abre el diálogo PF1, que funcionan **Single Attack** y **Full Attack**, y que el módulo no muestra una card descriptiva ni reconstruye fórmulas.
8. Abrir un contenedor y revisar carga/cantidad sin cambiar el estado equipado al tocar una fila.
9. Verificar Chat con mensajes públicos, tiradas, OOC, susurros y contenido oculto.
10. Cambiar los HP desde el GM y verificar la actualización sin recarga manual.
11. Reasignar el personaje y probar una sesión corta mediante el acceso remoto real de la mesa.

Si PF1 cambia su modelo interno, las rutas se ajustan en `scripts/pf1-adapter.mjs` y `scripts/adapters/`. La aplicación y la plantilla consumen DTO simples y no leen estructuras complejas de PF1.
