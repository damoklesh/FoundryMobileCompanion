import { collectionValues } from "./adapter-utils.mjs";
import { TacticalGeometryVisibilityPolicy } from "../tactical-geometry-visibility-policy.mjs";
import { WallClippingService } from "../wall-clipping-service.mjs";

function rounded(value) {
  return Math.round(Number(value) * 10000) / 10000;
}

function doorState(wall, constants) {
  const state = Number(wall.ds);
  if (state === (constants.WALL_DOOR_STATES?.OPEN ?? 1)) return "open";
  if (state === (constants.WALL_DOOR_STATES?.LOCKED ?? 2)) return "locked";
  return "closed";
}

function barrierKind({ blocksMovement, blocksSight, limited }) {
  if (limited) return "terrain";
  if (blocksMovement && blocksSight) return "solid";
  if (blocksMovement) return "movement";
  return "sight";
}

export class TacticalGeometryAdapter {
  constructor({
    enabled = () => false,
    constants = globalThis.CONST,
    visibilityPolicy = null,
    clippingService = null
  } = {}) {
    this.constants = constants ?? {};
    this.visibility = visibilityPolicy ?? new TacticalGeometryVisibilityPolicy({ enabled, constants });
    this.clipping = clippingService ?? new WallClippingService();
  }

  getGeometry(scene, observerToken, coordinates, viewport) {
    const movementNone = this.constants.WALL_MOVEMENT_TYPES?.NONE ?? 0;
    const sightNone = this.constants.WALL_SENSE_TYPES?.NONE ?? 0;
    const sightLimited = this.constants.WALL_SENSE_TYPES?.LIMITED ?? 10;

    return collectionValues(scene?.walls).flatMap((wall) => {
      if (!this.visibility.canDisplayWall(observerToken, wall)) return [];
      const [x0, y0, x1, y1] = wall.c.map(Number);
      const clipped = this.clipping.clip(
        coordinates.scenePointToGridPoint({ x: x0, y: y0 }),
        coordinates.scenePointToGridPoint({ x: x1, y: y1 }),
        viewport
      );
      if (!clipped) return [];

      const regularDoor = this.visibility.canIdentifyDoor(wall);
      const state = regularDoor ? doorState(wall, this.constants) : null;
      const open = state === "open";
      const rawMovement = Number(wall.move ?? movementNone) !== movementNone;
      const rawSight = Number(wall.sight ?? sightNone) !== sightNone;
      const blocksMovement = rawMovement && !open;
      const blocksSight = rawSight && !open;
      const limited = Number(wall.sight ?? sightNone) === sightLimited;
      const start = {
        x: rounded(clipped.start.x - viewport.columnStart),
        y: rounded(clipped.start.y - viewport.rowStart)
      };
      const end = {
        x: rounded(clipped.end.x - viewport.columnStart),
        y: rounded(clipped.end.y - viewport.rowStart)
      };
      const kind = barrierKind({ blocksMovement: rawMovement, blocksSight: rawSight, limited });

      return [{
        id: wall.id,
        start,
        end,
        blocksMovement,
        blocksSight,
        type: regularDoor ? "door" : "wall",
        door: regularDoor ? {
          state,
          marker: { x: rounded((start.x + end.x) / 2), y: rounded((start.y + end.y) / 2) }
        } : null,
        direction: Number(wall.dir) || 0,
        className: `is-${regularDoor ? "door" : "wall"} is-${kind}${state ? ` is-${state}` : ""}`
      }];
    });
  }
}
