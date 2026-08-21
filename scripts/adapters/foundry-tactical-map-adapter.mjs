import { collectionValues } from "./adapter-utils.mjs";
import { GridCoordinateService } from "../grid-coordinate-service.mjs";
import { TacticalVisibilityPolicy } from "../tactical-visibility-policy.mjs";
import { TokenMovementService } from "../token-movement-service.mjs";
import { TacticalGeometryAdapter } from "./tactical-geometry-adapter.mjs";

function localize(key, fallback, data = null) {
  const i18n = globalThis.game?.i18n;
  const translated = data ? i18n?.format?.(key, data) : i18n?.localize?.(key);
  return translated && translated !== key ? translated : fallback;
}

function tokenImage(token) {
  return token?.texture?.src ?? token?.actor?.img ?? "icons/svg/mystery-man.svg";
}

function tokenSourceGeometry(token) {
  const source = token?._source ?? {};
  return {
    x: Number(source.x ?? token?.x) || 0,
    y: Number(source.y ?? token?.y) || 0,
    width: Number(source.width ?? token?.width) || 1,
    height: Number(source.height ?? token?.height) || 1
  };
}

function relationPresentation(relation) {
  switch (relation) {
    case "self": return { relationClass: "is-self is-own", relationIcon: "fa-shield-halved" };
    case "ally": return { relationClass: "is-ally", relationIcon: "fa-user-group" };
    case "enemy": return { relationClass: "is-enemy", relationIcon: "fa-skull" };
    default: return { relationClass: "is-neutral", relationIcon: "fa-circle-question" };
  }
}

function staticBackgroundSource(scene) {
  const thumbnail = scene?.thumb ?? scene?.thumbnail;
  if (thumbnail) return thumbnail;
  const source = scene?.background?.src;
  if (!source || /\.(?:mp4|m4v|webm|ogv)(?:$|[?#])/i.test(source)) return null;
  return source;
}

function neutralState(code, scene = null) {
  return {
    available: false,
    code,
    sceneName: scene?.name ?? "",
    message: localize(`MOBILE_COMPANION.Map.State.${code}`, code)
  };
}

export class FoundryTacticalMapAdapter {
  constructor(actor, {
    gameRef = globalThis.game,
    viewportSize = 9,
    backgroundEnabled = null,
    geometryEnabled = null,
    visibilityPolicy = null,
    movementService = null,
    geometryAdapter = null
  } = {}) {
    if (!actor) throw new TypeError("FoundryTacticalMapAdapter necesita el Actor asignado.");
    this.actor = actor;
    this.game = gameRef;
    this.viewportSize = viewportSize;
    this.backgroundEnabled = backgroundEnabled ?? (() => false);
    this.visibility = visibilityPolicy ?? new TacticalVisibilityPolicy({
      user: gameRef?.user,
      users: gameRef?.users
    });
    this.movement = movementService ?? new TokenMovementService({ actor, user: gameRef?.user });
    this.geometry = geometryAdapter ?? new TacticalGeometryAdapter({ enabled: geometryEnabled ?? (() => false) });
  }

  currentScene() {
    return this.game?.scenes?.current ?? this.game?.scenes?.active ?? null;
  }

  ownToken(scene = this.currentScene()) {
    return collectionValues(scene?.tokens).find((token) => token.actorId === this.actor.id) ?? null;
  }

  getMap({ selectedOffset = null, movementMode = false } = {}) {
    const scene = this.currentScene();
    if (!scene) return neutralState("NoScene");

    let coordinates;
    try {
      coordinates = new GridCoordinateService(scene);
    } catch (error) {
      console.debug("Mobile Companion | Scene táctica no representable", error);
      return neutralState("InvalidScene", scene);
    }
    if (!coordinates.isSquare) return neutralState("UnsupportedGrid", scene);

    const ownToken = this.ownToken(scene);
    if (!ownToken) return neutralState("NoToken", scene);
    const ownOffset = coordinates.pointToOffset(tokenSourceGeometry(ownToken));
    if (!coordinates.contains(ownOffset)) return neutralState("TokenOutside", scene);

    const viewport = coordinates.viewport(ownOffset, this.viewportSize);
    const geometrySegments = this.geometry.getGeometry(scene, ownToken, coordinates, viewport);
    const visibleTokens = collectionValues(scene.tokens)
      .filter((token) => this.visibility.canDisplay(ownToken, token))
      .map((token) => {
        const sourceGeometry = tokenSourceGeometry(token);
        const offset = coordinates.pointToOffset(sourceGeometry);
        const relation = this.visibility.relation(ownToken, token);
        const img = tokenImage(token);
        return {
          id: token.id,
          actorId: token.actorId,
          name: token.name ?? token.actor?.name ?? "Token",
          img,
          x: sourceGeometry.x,
          y: sourceGeometry.y,
          gridX: offset.j,
          gridY: offset.i,
          viewportX: offset.j - viewport.columnStart,
          viewportY: offset.i - viewport.rowStart,
          disposition: Number(token.disposition) || 0,
          relation,
          ...relationPresentation(relation),
          offset,
          label: coordinates.contains(offset) ? coordinates.label(offset) : "",
          width: sourceGeometry.width,
          height: sourceGeometry.height,
          own: relation === "self"
        };
      })
      .filter(({ offset }) => (
        offset.i >= viewport.rowStart
        && offset.i < viewport.rowEnd
        && offset.j >= viewport.columnStart
        && offset.j < viewport.columnEnd
      ));

    const tokenByCell = new Map(
      visibleTokens.map((token) => [`${token.offset.i}:${token.offset.j}`, token])
    );

    const selected = selectedOffset && coordinates.contains(selectedOffset)
      ? { i: Number(selectedOffset.i), j: Number(selectedOffset.j) }
      : null;
    const canMove = this.movement.canMove(ownToken);
    const distance = selected ? coordinates.distance(ownOffset, selected) : null;
    const columns = [];
    for (let j = viewport.columnStart; j < viewport.columnEnd; j += 1) {
      columns.push({ j, label: coordinates.label({ i: 0, j }).replace(/\d+$/, "") });
    }
    const rows = [];
    for (let i = viewport.rowStart; i < viewport.rowEnd; i += 1) {
      const cells = [];
      for (let j = viewport.columnStart; j < viewport.columnEnd; j += 1) {
        const offset = { i, j };
        const token = tokenByCell.get(`${i}:${j}`) ?? null;
        const label = coordinates.label(offset);
        cells.push({
          i,
          j,
          label,
          token,
          selected: Boolean(selected && selected.i === i && selected.j === j),
          current: ownOffset.i === i && ownOffset.j === j,
          selectable: Boolean(
            movementMode
            && canMove
            && coordinates.footprintFits(offset, ownToken.width, ownToken.height)
            && !(ownOffset.i === i && ownOffset.j === j)
          )
        });
      }
      rows.push({ i, label: i + 1, cells });
    }

    const backgroundAllowed = Boolean(this.backgroundEnabled(scene));
    const backgroundSource = backgroundAllowed ? staticBackgroundSource(scene) : null;
    const gridDistance = Number(scene.grid?.distance) || 0;
    const movementSpeed = Number(
      this.actor.getRollData?.()?.attributes?.speed?.land?.total
      ?? this.actor.system?.attributes?.speed?.land?.total
      ?? this.actor.system?.attributes?.speed?.land?.base
    );

    return {
      available: true,
      sceneId: scene.id,
      sceneName: scene.name,
      positionLabel: coordinates.label(ownOffset),
      gridDistance,
      units: scene.grid?.units ?? "",
      movementSpeed: Number.isFinite(movementSpeed) ? movementSpeed : null,
      columns,
      rows,
      visibleTokens,
      viewport,
      geometry: {
        available: geometrySegments.length > 0,
        hasDoors: geometrySegments.some(({ type }) => type === "door"),
        viewBox: `0 0 ${viewport.visibleColumns} ${viewport.visibleRows}`,
        segments: geometrySegments
      },
      background: backgroundSource ? {
        src: backgroundSource,
        widthPercent: (viewport.totalColumns / viewport.visibleColumns) * 100,
        heightPercent: (viewport.totalRows / viewport.visibleRows) * 100,
        leftPercent: -(viewport.columnStart / viewport.visibleColumns) * 100,
        topPercent: -(viewport.rowStart / viewport.visibleRows) * 100
      } : null,
      movement: {
        active: Boolean(movementMode),
        canMove,
        selected,
        selectedLabel: selected ? coordinates.label(selected) : "",
        distance,
        canConfirm: Boolean(selected && canMove && (selected.i !== ownOffset.i || selected.j !== ownOffset.j))
      }
    };
  }

  async moveOwnToken(destination) {
    const scene = this.currentScene();
    const token = this.ownToken(scene);
    const moved = await this.movement.move(scene, token, destination);
    return {
      ...moved,
      label: localize("MOBILE_COMPANION.Map.MoveComplete", "Movimiento completado"),
      detail: localize("MOBILE_COMPANION.Map.MoveCompleteDetail", `Posición actual: ${moved.label}`, { position: moved.label })
    };
  }
}
