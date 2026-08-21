import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { columnName, GridCoordinateService } from "../scripts/grid-coordinate-service.mjs";
import { TacticalVisibilityPolicy } from "../scripts/tactical-visibility-policy.mjs";
import { TokenMovementService } from "../scripts/token-movement-service.mjs";
import { FoundryTacticalMapAdapter } from "../scripts/adapters/foundry-tactical-map-adapter.mjs";

globalThis.game = {
  user: { id: "user-1" },
  i18n: {
    localize: (key) => key,
    format: (key, data) => `${key}:${data.position}`
  }
};

function fixture({ background = false, geometry = false, canvasReady = false } = {}) {
  const grid = {
    isSquare: true,
    type: 1,
    size: 50,
    sizeX: 50,
    sizeY: 50,
    distance: 5,
    units: "ft",
    getOffset: ({ x, y }) => ({ i: Math.floor(y / 50), j: Math.floor(x / 50) }),
    getTopLeftPoint: ({ i, j }) => ({ x: j * 50, y: i * 50 })
  };
  const actor = {
    id: "actor-1",
    name: "Thorgar",
    img: "thorgar.webp",
    isOwner: true,
    system: { attributes: { speed: { land: { base: 30 } } } },
    getRollData: () => ({ attributes: { speed: { land: { total: 30 } } } })
  };
  const allyActor = {
    id: "actor-2",
    img: "ally.webp",
    statuses: new Set(),
    testUserPermission: () => false
  };
  const enemyActor = { id: "actor-3", statuses: new Set(), testUserPermission: () => true };
  const invisibleAllyActor = {
    id: "actor-5",
    statuses: new Set(["invisible"]),
    testUserPermission: () => true
  };
  const neutralActor = { id: "actor-6", statuses: new Set(), testUserPermission: () => true };
  const scene = {
    id: "scene-1",
    name: "Cripta de los Susurros",
    width: 1000,
    height: 1000,
    grid,
    background: { src: "crypt.webp" },
    getDimensions: () => ({ sceneX: 100, sceneY: 200, sceneWidth: 1000, sceneHeight: 1000 })
  };
  scene.walls = [{
    id: "wall-1", c: [100, 600, 500, 600], move: 20, sight: 20, door: 0, ds: 0, dir: 0
  }];
  const moves = [];
  const own = {
    id: "token-1",
    actorId: actor.id,
    actor,
    name: "Thorgar",
    x: 300,
    y: 600,
    width: 1,
    height: 1,
    disposition: 1,
    texture: { src: "thorgar-token.webp" },
    object: { visible: true },
    parent: scene,
    canUserModify: () => true,
    async move(point) {
      moves.push(point);
      this.x = point.x;
      this.y = point.y;
      return true;
    }
  };
  const ally = {
    id: "token-2", actorId: allyActor.id, actor: allyActor, name: "Lysandra",
    x: 200, y: 650, width: 1, height: 1, disposition: 1, hidden: false, object: { visible: true }, parent: scene
  };
  const enemy = {
    id: "token-3", actorId: enemyActor.id, actor: enemyActor, name: "Esqueleto",
    x: 350, y: 600, width: 1, height: 1, disposition: -1, hidden: false, object: { visible: true }, parent: scene
  };
  const hiddenAlly = {
    id: "token-4", actorId: "actor-4", actor: allyActor, name: "Aliado oculto",
    x: 400, y: 600, width: 1, height: 1, disposition: 1, hidden: true, object: { visible: true }, parent: scene
  };
  const invisibleAlly = {
    id: "token-5", actorId: invisibleAllyActor.id, actor: invisibleAllyActor, name: "Aliado invisible",
    x: 250, y: 600, width: 1, height: 1, disposition: 1, hidden: false, object: { visible: false }, parent: scene
  };
  const neutral = {
    id: "token-6", actorId: neutralActor.id, actor: neutralActor, name: "Mercader neutral",
    x: 300, y: 550, width: 1, height: 1, disposition: 0, hidden: false, object: { visible: true }, parent: scene
  };
  const hiddenEnemy = {
    id: "token-7", actorId: enemyActor.id, actor: enemyActor, name: "Enemigo oculto",
    x: 350, y: 550, width: 1, height: 1, disposition: -1, hidden: true, object: { visible: true }, parent: scene
  };
  scene.tokens = [own, ally, enemy, hiddenAlly, invisibleAlly, neutral, hiddenEnemy];
  const gameRef = {
    user: globalThis.game.user,
    users: [{ id: "user-1", isGM: false, character: actor }],
    scenes: { current: scene }
  };
  const visibilityPolicy = new TacticalVisibilityPolicy({
    user: gameRef.user,
    users: gameRef.users,
    canvasRef: () => ({ ready: canvasReady })
  });
  const adapter = new FoundryTacticalMapAdapter(actor, {
    gameRef,
    backgroundEnabled: () => background,
    geometryEnabled: () => geometry,
    visibilityPolicy
  });
  return {
    actor, allyActor, scene, own, ally, enemy, hiddenAlly, invisibleAlly, neutral, hiddenEnemy, moves, adapter
  };
}

test("convierte columnas y coordenadas con padding de Scene", () => {
  assert.equal(columnName(0), "A");
  assert.equal(columnName(25), "Z");
  assert.equal(columnName(26), "AA");
  assert.equal(columnName(51), "AZ");

  const { scene } = fixture();
  const service = new GridCoordinateService(scene);
  assert.deepEqual(service.pointToOffset({ x: 300, y: 600 }), { i: 8, j: 4 });
  assert.equal(service.label({ i: 8, j: 4 }), "E9");
  assert.deepEqual(service.offsetToPoint({ i: 8, j: 5 }), { x: 350, y: 600 });
  assert.equal(service.footprintFits({ i: 18, j: 18 }, 2, 2), true);
  assert.equal(service.footprintFits({ i: 19, j: 19 }, 2, 2), false);
});

test("centra una ventana 9x9 y la mantiene dentro de los límites", () => {
  const { scene } = fixture();
  const service = new GridCoordinateService(scene);
  assert.deepEqual(service.viewport({ i: 8, j: 4 }, 9), {
    rowStart: 4, rowEnd: 13, columnStart: 0, columnEnd: 9,
    visibleRows: 9, visibleColumns: 9, totalRows: 20, totalColumns: 20
  });
  assert.equal(service.viewport({ i: 19, j: 19 }, 9).rowStart, 11);
  assert.equal(service.viewport({ i: 19, j: 19 }, 9).columnStart, 11);
});

test("sin Canvas muestra self y aliados seguros sin exigir permiso OBSERVER", () => {
  const { own, ally, enemy, hiddenAlly, invisibleAlly, neutral, hiddenEnemy } = fixture();
  const policy = new TacticalVisibilityPolicy({
    user: globalThis.game.user,
    users: [{ isGM: false, character: { id: "actor-player" } }],
    canvasRef: () => ({ ready: false }),
    friendlyDisposition: 1,
    hostileDisposition: -1
  });
  assert.equal(policy.relation(own, own), "self");
  assert.equal(policy.relation(own, ally), "ally");
  assert.equal(policy.relation(own, enemy), "enemy");
  assert.equal(policy.relation(own, neutral), "neutral");
  assert.equal(policy.canDisplay(own, own), true);
  assert.equal(policy.canDisplay(own, ally), true);
  assert.equal(policy.canDisplay(own, enemy), false);
  assert.equal(policy.canDisplay(own, neutral), false);
  assert.equal(policy.canDisplay(own, hiddenAlly), false);
  assert.equal(policy.canDisplay(own, invisibleAlly), false);
  assert.equal(policy.canDisplay(own, hiddenEnemy), false);
  assert.equal(policy.relation(own, { ...enemy, id: "assigned", actorId: "actor-player" }), "ally");
});

test("con Canvas preparado delega en token.object.visible para aliados, enemigos y neutrales", () => {
  const { own, ally, enemy, hiddenAlly, invisibleAlly, neutral, hiddenEnemy } = fixture();
  const policy = new TacticalVisibilityPolicy({
    user: globalThis.game.user,
    canvasRef: () => ({ ready: true }),
    friendlyDisposition: 1,
    hostileDisposition: -1
  });
  assert.equal(policy.canDisplay(own, own), true);
  assert.equal(policy.canDisplay(own, ally), true);
  assert.equal(policy.canDisplay(own, enemy), true);
  assert.equal(policy.canDisplay(own, neutral), true);
  assert.equal(policy.canDisplay(own, invisibleAlly), false);
  assert.equal(policy.canDisplay(own, hiddenAlly), false);
  assert.equal(policy.canDisplay(own, hiddenEnemy), false);
});

test("sin Canvas construye el DTO centrado en E9 sin revelar enemigos", () => {
  const { adapter } = fixture();
  const map = adapter.getMap();
  assert.equal(map.available, true);
  assert.equal(map.sceneName, "Cripta de los Susurros");
  assert.equal(map.positionLabel, "E9");
  assert.equal(map.rows.length, 9);
  assert.equal(map.columns.length, 9);
  assert.deepEqual(map.visibleTokens.map(({ name }) => name), ["Thorgar", "Lysandra"]);
  assert.deepEqual(
    map.visibleTokens.map(({ id, actorId, img, x, y, gridX, gridY, disposition, relation }) => ({
      id, actorId, img, x, y, gridX, gridY, disposition, relation
    })),
    [
      {
        id: "token-1", actorId: "actor-1", img: "thorgar-token.webp",
        x: 300, y: 600, gridX: 4, gridY: 8, disposition: 1, relation: "self"
      },
      {
        id: "token-2", actorId: "actor-2", img: "ally.webp",
        x: 200, y: 650, gridX: 2, gridY: 9, disposition: 1, relation: "ally"
      }
    ]
  );
  assert.equal(map.background, null);
  assert.equal(map.movementSpeed, 30);
});

test("con Canvas activo incorpora aliados y enemigos que Foundry marca visibles", () => {
  const map = fixture({ canvasReady: true }).adapter.getMap();
  assert.deepEqual(
    map.visibleTokens.map(({ name, relation }) => ({ name, relation })),
    [
      { name: "Thorgar", relation: "self" },
      { name: "Lysandra", relation: "ally" },
      { name: "Esqueleto", relation: "enemy" },
      { name: "Mercader neutral", relation: "neutral" }
    ]
  );
  assert.equal(map.visibleTokens.some(({ name }) => name === "Aliado invisible"), false);
});

test("un aliado desaparece del modelo al adquirir invisibilidad", () => {
  const { adapter, allyActor } = fixture();
  assert.equal(adapter.getMap().visibleTokens.some(({ name }) => name === "Lysandra"), true);
  allyActor.statuses.add("invisible");
  assert.equal(adapter.getMap().visibleTokens.some(({ name }) => name === "Lysandra"), false);
  allyActor.statuses.delete("invisible");
  assert.equal(adapter.getMap().visibleTokens.some(({ name }) => name === "Lysandra"), true);
});

test("la geometría local solo aparece cuando el GM la autoriza", () => {
  assert.equal(fixture().adapter.getMap().geometry.available, false);
  const geometry = fixture({ geometry: true }).adapter.getMap().geometry;
  assert.equal(geometry.available, true);
  assert.equal(geometry.segments.length, 1);
  assert.equal(geometry.segments[0].id, "wall-1");
  assert.equal(geometry.segments[0].type, "wall");
});

test("solo incorpora el fondo estático cuando el GM lo permite", () => {
  assert.equal(fixture().adapter.getMap().background, null);
  const enabled = fixture({ background: true });
  enabled.scene.thumb = "thumb.png";
  const background = enabled.adapter.getMap().background;
  assert.equal(background.src, "crypt.webp");
  assert.equal(background.widthPercent > 100, true);

  const video = fixture({ background: true });
  video.scene.background.src = "animated-map.webm";
  video.scene.thumb = "thumb.png";
  assert.equal(video.adapter.getMap().background.src, "thumb.png");

  const noFallback = fixture({ background: true });
  noFallback.scene.background.src = "animated-map.webm";
  noFallback.scene.thumb = null;
  noFallback.scene.thumbnail = null;
  assert.equal(noFallback.adapter.getMap().background, null);
});

test("el fondo comparte el origen y viewport de la grid", () => {
  const topLeft = fixture({ background: true });
  topLeft.own.x = 100;
  topLeft.own.y = 200;
  const first = topLeft.adapter.getMap().background;
  assert.equal(first.leftPercent, 0);
  assert.equal(first.topPercent, 0);

  const edge = fixture({ background: true });
  edge.own.x = 1050;
  edge.own.y = 1150;
  const last = edge.adapter.getMap().background;
  assert.equal(last.leftPercent, -(11 / 9) * 100);
  assert.equal(last.topPercent, -(11 / 9) * 100);
});

test("expone estados seguros para escena ausente, token ausente y grid no soportado", () => {
  const missingScene = fixture();
  missingScene.adapter.game.scenes.current = null;
  assert.equal(missingScene.adapter.getMap().code, "NoScene");

  const missingToken = fixture();
  missingToken.scene.tokens = [];
  assert.equal(missingToken.adapter.getMap().code, "NoToken");

  const unsupported = fixture();
  unsupported.scene.grid.isSquare = false;
  unsupported.scene.grid.type = 2;
  assert.equal(unsupported.adapter.getMap().code, "UnsupportedGrid");
});

test("selecciona F9, calcula distancia y mueve únicamente el token propio", async () => {
  const { adapter, moves } = fixture();
  const selected = adapter.getMap({ movementMode: true, selectedOffset: { i: 8, j: 5 } });
  assert.equal(selected.movement.selectedLabel, "F9");
  assert.equal(selected.movement.distance.value, 5);
  assert.equal(selected.movement.canConfirm, true);

  const result = await adapter.moveOwnToken({ i: 8, j: 5 });
  assert.deepEqual(moves, [{ x: 350, y: 600 }]);
  assert.equal(result.label, "Movimiento completado");
  assert.equal(adapter.getMap().positionLabel, "F9");
});

test("al mover el observador mantiene self centrado y desplaza los demás relativamente", async () => {
  const { adapter, own } = fixture({ canvasReady: true });
  const before = adapter.getMap();
  const ownBefore = before.visibleTokens.find(({ relation }) => relation === "self");
  const allyBefore = before.visibleTokens.find(({ relation }) => relation === "ally");
  const enemyBefore = before.visibleTokens.find(({ relation }) => relation === "enemy");
  assert.deepEqual(
    [ownBefore.viewportX, allyBefore.viewportX, enemyBefore.viewportX],
    [4, 2, 5]
  );

  // Foundry puede mantener token.x/y en la posición animada mientras _source
  // ya contiene el destino persistido.
  own._source = { x: own.x, y: own.y, width: own.width, height: own.height };
  own.move = async (point) => {
    own._source.x = point.x;
    own._source.y = point.y;
    return true;
  };
  await adapter.moveOwnToken({ i: 8, j: 6 });
  assert.equal(own.x, 300);
  const after = adapter.getMap();
  const ownAfter = after.visibleTokens.find(({ relation }) => relation === "self");
  const allyAfter = after.visibleTokens.find(({ relation }) => relation === "ally");
  const enemyAfter = after.visibleTokens.find(({ relation }) => relation === "enemy");
  assert.equal(after.positionLabel, "G9");
  assert.deepEqual(
    [ownAfter.viewportX, allyAfter.viewportX, enemyAfter.viewportX],
    [4, 0, 3]
  );
  assert.equal(allyAfter.gridX, allyBefore.gridX);
  assert.equal(enemyAfter.gridX, enemyBefore.gridX);
});

test("TokenMovementService rechaza tokens ajenos y grids no cuadrados", async () => {
  const { actor, scene, enemy } = fixture();
  const movement = new TokenMovementService({ actor, user: globalThis.game.user });
  await assert.rejects(() => movement.move(scene, enemy, { i: 1, j: 1 }), /permiso/);
  scene.grid.isSquare = false;
  scene.grid.type = 2;
  const own = scene.tokens[0];
  await assert.rejects(() => movement.move(scene, own, { i: 1, j: 1 }), /cuadrículas cuadradas/);
});

test("el mapa funciona sin Canvas y no depende del hook canvasReady", async () => {
  const sources = await Promise.all([
    "scripts/grid-coordinate-service.mjs",
    "scripts/tactical-visibility-policy.mjs",
    "scripts/tactical-geometry-visibility-policy.mjs",
    "scripts/wall-clipping-service.mjs",
    "scripts/token-movement-service.mjs",
    "scripts/adapters/tactical-geometry-adapter.mjs",
    "scripts/adapters/foundry-tactical-map-adapter.mjs"
  ].map((file) => readFile(file, "utf8")));
  assert.doesNotMatch(sources.join("\n"), /Hooks\.on\(["']canvasReady|Hooks\.once\(["']canvasReady/);
  const map = fixture({ canvasReady: false }).adapter.getMap();
  assert.equal(map.available, true);
  assert.deepEqual(map.visibleTokens.map(({ relation }) => relation), ["self", "ally"]);
});
