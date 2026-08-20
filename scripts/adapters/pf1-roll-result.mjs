export function extractD20RollResult(result, label) {
  const roll = result?.rolls?.[0];
  const naturalRoll = Number(roll?.d20?.total);
  const modifier = Number(roll?.bonus);
  const total = Number(roll?.total);

  if (!roll || ![naturalRoll, modifier, total].every(Number.isFinite)) {
    throw new TypeError(
      "PF1 no devolvió un ChatMessage con un D20RollPF evaluado en rolls[0]."
    );
  }

  return {
    label: String(label ?? "").trim(),
    naturalRoll,
    modifier,
    total
  };
}
