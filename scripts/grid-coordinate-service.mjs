const DEFAULT_VIEWPORT_SIZE = 9;

function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function positiveInteger(value, fallback = 1) {
  const number = Math.ceil(finiteNumber(value, fallback));
  return number > 0 ? number : fallback;
}

export function columnName(index) {
  if (!Number.isInteger(index) || index < 0) throw new RangeError("La columna debe ser un entero positivo.");
  let value = index + 1;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

export class GridCoordinateService {
  constructor(scene) {
    if (!scene) throw new TypeError("GridCoordinateService necesita una Scene.");
    if (!scene.grid) throw new TypeError("La Scene no contiene una instancia de grid.");
    this.scene = scene;
    this.grid = scene.grid;
    this.dimensions = typeof scene.getDimensions === "function" ? scene.getDimensions() : scene.dimensions;
    if (!this.dimensions) throw new TypeError("La Scene no expone dimensiones.");
  }

  get isSquare() {
    return this.grid.isSquare === true || this.grid.type === 1;
  }

  get bounds() {
    const sizeX = positiveInteger(this.grid.sizeX ?? this.grid.size);
    const sizeY = positiveInteger(this.grid.sizeY ?? this.grid.size);
    const width = finiteNumber(this.dimensions.sceneWidth ?? this.scene.width);
    const height = finiteNumber(this.dimensions.sceneHeight ?? this.scene.height);
    return {
      rows: positiveInteger(height / sizeY),
      columns: positiveInteger(width / sizeX),
      sizeX,
      sizeY
    };
  }

  pointToOffset(point) {
    const localPoint = {
      x: finiteNumber(point?.x) - finiteNumber(this.dimensions.sceneX),
      y: finiteNumber(point?.y) - finiteNumber(this.dimensions.sceneY)
    };
    const offset = this.grid.getOffset(localPoint);
    return { i: finiteNumber(offset?.i), j: finiteNumber(offset?.j) };
  }

  scenePointToGridPoint(point) {
    const { sizeX, sizeY } = this.bounds;
    return {
      x: (finiteNumber(point?.x) - finiteNumber(this.dimensions.sceneX)) / sizeX,
      y: (finiteNumber(point?.y) - finiteNumber(this.dimensions.sceneY)) / sizeY
    };
  }

  offsetToPoint(offset) {
    this.assertInside(offset);
    const localPoint = this.grid.getTopLeftPoint({ i: offset.i, j: offset.j });
    return {
      x: finiteNumber(localPoint?.x) + finiteNumber(this.dimensions.sceneX),
      y: finiteNumber(localPoint?.y) + finiteNumber(this.dimensions.sceneY)
    };
  }

  label(offset) {
    return `${columnName(offset.j)}${offset.i + 1}`;
  }

  contains(offset) {
    const { rows, columns } = this.bounds;
    return Number.isInteger(offset?.i) && Number.isInteger(offset?.j)
      && offset.i >= 0 && offset.j >= 0 && offset.i < rows && offset.j < columns;
  }

  footprintFits(offset, width = 1, height = 1) {
    if (!this.contains(offset)) return false;
    const { rows, columns } = this.bounds;
    const occupiedColumns = Math.max(1, Math.ceil(finiteNumber(width, 1)));
    const occupiedRows = Math.max(1, Math.ceil(finiteNumber(height, 1)));
    return offset.j + occupiedColumns <= columns && offset.i + occupiedRows <= rows;
  }

  assertInside(offset) {
    if (!this.contains(offset)) throw new RangeError("La celda seleccionada queda fuera de la Scene.");
  }

  viewport(center, requestedSize = DEFAULT_VIEWPORT_SIZE) {
    this.assertInside(center);
    const { rows, columns } = this.bounds;
    const size = positiveInteger(requestedSize, DEFAULT_VIEWPORT_SIZE);
    const visibleRows = Math.min(size, rows);
    const visibleColumns = Math.min(size, columns);
    const rowStart = Math.min(Math.max(center.i - Math.floor(visibleRows / 2), 0), rows - visibleRows);
    const columnStart = Math.min(Math.max(center.j - Math.floor(visibleColumns / 2), 0), columns - visibleColumns);
    return {
      rowStart,
      rowEnd: rowStart + visibleRows,
      columnStart,
      columnEnd: columnStart + visibleColumns,
      visibleRows,
      visibleColumns,
      totalRows: rows,
      totalColumns: columns
    };
  }

  distance(origin, destination) {
    this.assertInside(origin);
    this.assertInside(destination);
    const rowDelta = Math.abs(destination.i - origin.i);
    const columnDelta = Math.abs(destination.j - origin.j);
    const spaces = Math.max(rowDelta, columnDelta);
    return {
      spaces,
      value: spaces * finiteNumber(this.grid.distance, 1),
      units: this.grid.units ?? ""
    };
  }
}
