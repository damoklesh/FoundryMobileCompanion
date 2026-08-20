export function collectionValues(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection.contents)) return collection.contents;
  if (typeof collection.values === "function") return [...collection.values()];
  if (typeof collection[Symbol.iterator] === "function") return [...collection];
  return [];
}

export function signed(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number >= 0 ? `+${number}` : String(number);
}

export function localize(key, fallback) {
  const translated = globalThis.game?.i18n?.localize?.(key);
  return translated && translated !== key ? translated : fallback;
}

export function normalizedText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

export function compareNames(left, right) {
  return String(left.name ?? "").localeCompare(String(right.name ?? ""), undefined, {
    sensitivity: "base"
  });
}

export function actionValues(item) {
  const runtime = collectionValues(item?.actions);
  return runtime.length ? runtime : collectionValues(item?.system?.actions);
}

export function safeActionLabels(item, action) {
  try {
    if (typeof action?.getLabels === "function") return action.getLabels() ?? {};
    if (typeof item?.getLabels === "function") return item.getLabels({ actionId: action?.id ?? action?._id }) ?? {};
  } catch (error) {
    console.debug("Mobile Companion | PF1 no pudo preparar las etiquetas de una acción", error);
  }
  return {};
}

export function itemById(actor, itemId) {
  if (!actor || !itemId) return null;
  return actor.items?.get?.(itemId)
    ?? actor.allItems?.find?.((item) => item.id === itemId || item._id === itemId)
    ?? collectionValues(actor.items).find((item) => item.id === itemId || item._id === itemId)
    ?? null;
}
