import { GridCoordinateService } from "./grid-coordinate-service.mjs";

export class TokenMovementService {
  constructor({ actor, user = globalThis.game?.user } = {}) {
    if (!actor) throw new TypeError("TokenMovementService necesita el Actor asignado.");
    this.actor = actor;
    this.user = user;
  }

  canMove(token) {
    if (!token || token.actorId !== this.actor.id || token.locked || !this.actor.isOwner) return false;
    if (typeof token.canUserModify === "function") return Boolean(token.canUserModify(this.user, "update"));
    return true;
  }

  async move(scene, token, destination) {
    if (!scene || token?.parent?.id && token.parent.id !== scene.id) {
      throw new Error("El token no pertenece a la escena táctica actual.");
    }
    if (!this.canMove(token)) throw new Error("No tienes permiso para mover este token.");
    if (typeof token.move !== "function") {
      throw new Error("Esta versión de Foundry no expone TokenDocument.move() en modo ligero.");
    }

    const coordinates = new GridCoordinateService(scene);
    if (!coordinates.isSquare) throw new Error("El movimiento móvil solo admite cuadrículas cuadradas.");
    if (!coordinates.footprintFits(destination, token.width, token.height)) {
      throw new Error("El token no cabe completo en la celda seleccionada.");
    }
    const point = coordinates.offsetToPoint(destination);
    const moved = await token.move(point);
    if (!moved) throw new Error("Foundry rechazó el movimiento del token.");
    return { ...point, offset: { i: destination.i, j: destination.j }, label: coordinates.label(destination) };
  }
}
