function hasCoordinates(wall) {
  return Array.isArray(wall?.c)
    && wall.c.length === 4
    && wall.c.every((value) => Number.isFinite(Number(value)));
}

export class TacticalGeometryVisibilityPolicy {
  constructor({
    enabled = () => false,
    constants = globalThis.CONST
  } = {}) {
    this.enabled = enabled;
    this.constants = constants ?? {};
  }

  canDisplayWall(observerToken, wall) {
    if (!observerToken || !hasCoordinates(wall) || !this.enabled()) return false;
    const noMovement = this.constants.WALL_MOVEMENT_TYPES?.NONE ?? 0;
    const noSight = this.constants.WALL_SENSE_TYPES?.NONE ?? 0;
    const noDoor = this.constants.WALL_DOOR_TYPES?.NONE ?? 0;
    return Number(wall.move ?? noMovement) !== noMovement
      || Number(wall.sight ?? noSight) !== noSight
      || Number(wall.door ?? noDoor) !== noDoor;
  }

  canIdentifyDoor(wall) {
    const regularDoor = this.constants.WALL_DOOR_TYPES?.DOOR ?? 1;
    return Number(wall?.door) === regularDoor;
  }
}
