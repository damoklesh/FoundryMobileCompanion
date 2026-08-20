import assert from "node:assert/strict";
import test from "node:test";

import { GridCoordinateService } from "../scripts/grid-coordinate-service.mjs";
import { TacticalGeometryAdapter } from "../scripts/adapters/tactical-geometry-adapter.mjs";
import { TacticalGeometryVisibilityPolicy } from "../scripts/tactical-geometry-visibility-policy.mjs";
import { WallClippingService } from "../scripts/wall-clipping-service.mjs";

const constants = {
  WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 },
  WALL_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 },
  WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 },
  WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 }
};

function fixture() {
  const scene = {
    width: 1000,
    height: 1000,
    getDimensions: () => ({ sceneX: 100, sceneY: 200, sceneWidth: 1000, sceneHeight: 1000 }),
    grid: {
      isSquare: true,
      type: 1,
      size: 50,
      sizeX: 50,
      sizeY: 50,
      getOffset: ({ x, y }) => ({ i: Math.floor(y / 50), j: Math.floor(x / 50) }),
      getTopLeftPoint: ({ i, j }) => ({ x: j * 50, y: i * 50 })
    },
    walls: [
      { id: "solid", c: [100, 600, 600, 600], move: 20, sight: 20, door: 0, ds: 0, dir: 0 },
      { id: "movement", c: [300, 400, 300, 800], move: 20, sight: 0, door: 0, ds: 0, dir: 0 },
      { id: "sight", c: [350, 400, 350, 800], move: 0, sight: 20, door: 0, ds: 0, dir: 0 },
      { id: "terrain", c: [400, 400, 400, 800], move: 0, sight: 10, door: 0, ds: 0, dir: 0 },
      { id: "closed-door", c: [200, 650, 250, 650], move: 20, sight: 20, door: 1, ds: 0, dir: 0 },
      { id: "open-door", c: [250, 650, 300, 650], move: 20, sight: 20, door: 1, ds: 1, dir: 0 },
      { id: "secret-door", c: [300, 650, 350, 650], move: 20, sight: 20, door: 2, ds: 2, dir: 0 },
      { id: "outside", c: [900, 300, 950, 300], move: 20, sight: 20, door: 0, ds: 0, dir: 0 }
    ]
  };
  const coordinates = new GridCoordinateService(scene);
  const viewport = coordinates.viewport({ i: 8, j: 4 }, 9);
  return { scene, coordinates, viewport, observer: { id: "token-1" } };
}

test("WallClippingService descarta segmentos externos y recorta los que cruzan el viewport", () => {
  const clipping = new WallClippingService();
  const viewport = { columnStart: 0, columnEnd: 9, rowStart: 4, rowEnd: 13 };
  assert.equal(clipping.clip({ x: 16, y: 2 }, { x: 17, y: 2 }, viewport), null);
  assert.deepEqual(clipping.clip({ x: -2, y: 8 }, { x: 12, y: 8 }, viewport), {
    start: { x: 0, y: 8 },
    end: { x: 9, y: 8 }
  });
});

test("TacticalGeometryVisibilityPolicy falla cerrada y nunca identifica puertas secretas", () => {
  const { observer, scene } = fixture();
  const disabled = new TacticalGeometryVisibilityPolicy({ enabled: () => false, constants });
  assert.equal(disabled.canDisplayWall(observer, scene.walls[0]), false);

  const enabled = new TacticalGeometryVisibilityPolicy({ enabled: () => true, constants });
  assert.equal(enabled.canDisplayWall(observer, scene.walls[0]), true);
  assert.equal(enabled.canIdentifyDoor(scene.walls[4]), true);
  assert.equal(enabled.canIdentifyDoor(scene.walls[6]), false);
});

test("transforma y clasifica walls locales sin entregar WallDocument al renderer", () => {
  const { scene, coordinates, viewport, observer } = fixture();
  const adapter = new TacticalGeometryAdapter({ enabled: () => true, constants });
  const geometry = adapter.getGeometry(scene, observer, coordinates, viewport);

  assert.equal(geometry.some(({ id }) => id === "outside"), false);
  assert.match(geometry.find(({ id }) => id === "solid").className, /is-solid/);
  assert.match(geometry.find(({ id }) => id === "movement").className, /is-movement/);
  assert.match(geometry.find(({ id }) => id === "sight").className, /is-sight/);
  assert.match(geometry.find(({ id }) => id === "terrain").className, /is-terrain/);

  const closedDoor = geometry.find(({ id }) => id === "closed-door");
  assert.equal(closedDoor.type, "door");
  assert.deepEqual(closedDoor.door.state, "closed");
  assert.equal(closedDoor.blocksMovement, true);

  const openDoor = geometry.find(({ id }) => id === "open-door");
  assert.equal(openDoor.door.state, "open");
  assert.equal(openDoor.blocksMovement, false);
  assert.equal(openDoor.blocksSight, false);

  const secretDoor = geometry.find(({ id }) => id === "secret-door");
  assert.equal(secretDoor.type, "wall");
  assert.equal(secretDoor.door, null);
  assert.equal("secret" in secretDoor, false);
  assert.doesNotMatch(secretDoor.className, /door|locked/);
});
