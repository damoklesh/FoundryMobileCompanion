import { collectionValues } from "./adapter-utils.mjs";

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function decodeHtml(value) {
  const text = String(value ?? "");
  if (globalThis.DOMParser) {
    return new DOMParser().parseFromString(`<textarea>${text}</textarea>`, "text/html")
      .querySelector("textarea")?.value ?? text;
  }
  return text
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function stripHtml(value) {
  const html = String(value ?? "");
  if (globalThis.DOMParser) {
    return normalizeText(new DOMParser().parseFromString(html, "text/html").body.textContent);
  }
  return normalizeText(decodeHtml(html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")));
}

function localized(key, fallback) {
  const value = globalThis.game?.i18n?.localize?.(key);
  return value && value !== key ? value : fallback;
}

function messageKind(message, attack = null) {
  const isRoll = Boolean(attack || message.isRoll || message.rolls?.length);
  const isWhisper = Boolean(message.whisper?.length);
  const oocStyle = globalThis.CONST?.CHAT_MESSAGE_STYLES?.OOC;
  const isOoc = message.style === oocStyle || message.type === "ooc" || message.type === 1;
  if (isWhisper) return "whisper";
  if (isRoll) return "roll";
  if (isOoc) return "ooc";
  return "message";
}

function rollSummary(message) {
  const roll = message.rolls?.[0];
  if (!roll) return null;
  const total = Number(roll.total);
  if (!Number.isFinite(total)) return null;
  const naturalRoll = Number.isFinite(Number(roll.d20?.total)) ? Number(roll.d20.total) : null;
  const modifier = Number.isFinite(Number(roll.bonus)) ? Number(roll.bonus) : null;
  return {
    total,
    formula: String(roll.formula ?? ""),
    naturalRoll,
    modifier,
    breakdown: naturalRoll !== null && modifier !== null
      ? `${naturalRoll} ${modifier >= 0 ? "+" : ""}${modifier} →`
      : ""
  };
}

function attributeValue(attributes, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = String(attributes ?? "").match(new RegExp(
    `(?:^|\\s)${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i"
  ));
  return decodeHtml(match?.[1] ?? match?.[2] ?? match?.[3] ?? "");
}

function inlineRollNodes(html) {
  if (globalThis.DOMParser) {
    const body = new DOMParser().parseFromString(String(html ?? ""), "text/html").body;
    return [...body.querySelectorAll(".inline-roll[data-roll], [data-roll].inline-result")].map((element) => ({
      dataRoll: element.getAttribute("data-roll") ?? "",
      text: normalizeText(element.textContent)
    }));
  }

  const nodes = [];
  const tagPattern = /<([a-z][\w:-]*)\b([^>]*\bdata-roll\s*=\s*[^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const match of String(html ?? "").matchAll(tagPattern)) {
    const classes = attributeValue(match[2], "class").split(/\s+/);
    const dataRoll = attributeValue(match[2], "data-roll");
    if (!dataRoll || (!classes.includes("inline-roll") && !classes.includes("inline-result"))) continue;
    nodes.push({ dataRoll, text: stripHtml(match[3]) });
  }
  return nodes;
}

function parseSerializedRoll(value) {
  const decoded = decodeHtml(value);
  const candidates = [decoded];
  try {
    const uriDecoded = decodeURIComponent(decoded);
    if (uriDecoded !== decoded) candidates.push(uriDecoded);
  } catch {
    // Foundry puede entregar JSON sin codificación URI.
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // Se prueban las demás representaciones conocidas.
    }
  }
  return null;
}

function naturalD20(serializedRoll) {
  const direct = Number(serializedRoll?.d20?.total);
  if (Number.isFinite(direct)) return direct;
  const terms = serializedRoll?.terms ?? serializedRoll?._terms ?? [];
  for (const term of terms) {
    if (Number(term?.faces ?? term?._faces) !== 20) continue;
    const active = (term.results ?? term._results ?? []).find((result) => (
      result?.active !== false && result?.discarded !== true
    ));
    const value = Number(active?.result ?? active?.value);
    if (Number.isFinite(value)) return value;
  }
  return null;
}

function rollTotal(roll) {
  const value = Number(roll?.total ?? roll?._total);
  return Number.isFinite(value) ? value : null;
}

function rollResultModel(roll, label) {
  const total = rollTotal(roll);
  const naturalRoll = naturalD20(roll);
  const directModifier = Number(roll?.bonus);
  const modifier = Number.isFinite(directModifier)
    ? directModifier
    : Number.isFinite(total) && Number.isFinite(naturalRoll) ? total - naturalRoll : null;
  if (![total, naturalRoll, modifier].every(Number.isFinite)) return null;
  return { label, naturalRoll, modifier, total };
}

function inlineRolls(html) {
  return inlineRollNodes(html).map(({ dataRoll, text }) => {
    const serialized = parseSerializedRoll(dataRoll);
    const textTotal = Number(String(text).match(/-?\d+(?:\.\d+)?/)?.[0]);
    const serializedTotal = Number(serialized?.total ?? serialized?._total);
    const total = Number.isFinite(serializedTotal) ? serializedTotal : textTotal;
    const naturalRoll = naturalD20(serialized);
    return {
      total: Number.isFinite(total) ? total : null,
      naturalRoll,
      modifier: Number.isFinite(total) && Number.isFinite(naturalRoll) ? total - naturalRoll : null,
      formula: String(serialized?.formula ?? serialized?._formula ?? "")
    };
  });
}

function attackEntries(text) {
  const entries = [];
  const pattern = /(?:Attack|Ataque)\s*#\s*(\d+)\s+(-?\d+)(?:\s*(?:Damage|Da(?:ñ|n)o)\s*(-?\d+))?/gi;
  for (const match of String(text ?? "").matchAll(pattern)) {
    const attackTotal = Number(match[2]);
    const damageTotal = Number(match[3]);
    if (!Number.isFinite(attackTotal)) continue;
    const index = Number(match[1]) || entries.length + 1;
    entries.push({
      index,
      attackLabel: `${localized("MOBILE_COMPANION.Chat.Attack", "Attack")} #${index}`,
      attackTotal,
      damageLabel: localized("MOBILE_COMPANION.Chat.Damage", "Damage"),
      damageTotal: Number.isFinite(damageTotal) ? damageTotal : null,
      hasDamage: Number.isFinite(damageTotal)
    });
  }
  return entries;
}

function attackLabel(html, message) {
  const modelLabel = normalizeText(message?.system?.action?.name);
  if (modelLabel) return modelLabel;
  if (globalThis.DOMParser) {
    const body = new DOMParser().parseFromString(String(html ?? ""), "text/html").body;
    const heading = body.querySelector(".card-header h3, .item-name h3, header h3");
    const label = normalizeText(heading?.textContent);
    if (label) return label;
  }
  const heading = String(html ?? "").match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i)?.[1];
  return stripHtml(heading) || stripHtml(message.flavor) || localized("MOBILE_COMPANION.Chat.Attack", "Attack");
}

function structuredAttackSummary(message, label) {
  const attacks = message?.system?.rolls?.attacks;
  const source = Array.isArray(attacks) ? attacks : attacks && typeof attacks === "object" ? Object.values(attacks) : [];
  const entries = source.map((attack, position) => {
    const attackRoll = attack?.attack ?? attack?.roll ?? attack;
    const attackTotal = rollTotal(attackRoll);
    if (!Number.isFinite(attackTotal)) return null;
    const damageSource = Array.isArray(attack?.damage)
      ? attack.damage
      : attack?.damage && typeof attack.damage === "object" ? Object.values(attack.damage) : [];
    const damageTotals = damageSource
      .map((part) => rollTotal(part?.roll ?? part))
      .filter(Number.isFinite);
    const damageTotal = damageTotals.length
      ? damageTotals.reduce((sum, value) => sum + value, 0)
      : null;
    const index = position + 1;
    const rollResult = rollResultModel(attackRoll, label);
    return {
      index,
      attackLabel: `${localized("MOBILE_COMPANION.Chat.Attack", "Attack")} #${index}`,
      attackTotal,
      damageLabel: localized("MOBILE_COMPANION.Chat.Damage", "Damage"),
      damageTotal,
      hasDamage: Number.isFinite(damageTotal),
      ...(rollResult ? { rollResult } : {})
    };
  }).filter(Boolean);
  if (entries.length === 0) return null;
  return { label, entries, rollResult: entries.find((entry) => entry.rollResult)?.rollResult ?? null };
}

export function extractPF1AttackSummary(message) {
  if (!message || message.visible === false || message.isContentVisible === false) return null;
  const html = String(message.content ?? "");
  const label = attackLabel(html, message);
  const structured = structuredAttackSummary(message, label);
  if (structured) return structured;
  if (!/chat-attack|data-action-id|class\s*=\s*["'][^"']*\bpf1\b[^"']*\bitem-card\b/i.test(html)) return null;
  const text = stripHtml(html);
  const entries = attackEntries(text);
  if (entries.length === 0) return null;

  const candidates = inlineRolls(html);
  let candidateIndex = 0;
  for (const entry of entries) {
    const matchIndex = candidates.findIndex((candidate, index) => (
      index >= candidateIndex
      && candidate.total === entry.attackTotal
      && Number.isFinite(candidate.naturalRoll)
    ));
    if (matchIndex < 0) continue;
    entry.rollResult = {
      label,
      naturalRoll: candidates[matchIndex].naturalRoll,
      modifier: candidates[matchIndex].modifier,
      total: entry.attackTotal
    };
    candidateIndex = matchIndex + 1;
  }

  return {
    label,
    entries,
    rollResult: entries.find((entry) => entry.rollResult)?.rollResult ?? null
  };
}

export class FoundryChatAdapter {
  constructor({ messages = globalThis.game?.messages, limit = 60 } = {}) {
    this.messages = messages;
    this.limit = limit;
  }

  attackRollResult(message) {
    return extractPF1AttackSummary(message)?.rollResult ?? null;
  }

  listMessages() {
    return collectionValues(this.messages)
      .filter((message) => message.visible !== false)
      .slice(-this.limit)
      .map((message) => {
        const contentVisible = message.isContentVisible !== false;
        const attack = contentVisible ? extractPF1AttackSummary(message) : null;
        const kind = messageKind(message, attack);
        const roll = contentVisible && !attack ? rollSummary(message) : null;
        return {
          id: message.id ?? message._id,
          alias: message.alias ?? message.speaker?.alias ?? message.author?.name ?? "Foundry",
          userId: message.user?.id ?? message.user ?? null,
          actorId: message.speaker?.actor ?? null,
          timestamp: Number(message.timestamp ?? 0),
          timeLabel: Number(message.timestamp)
            ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(message.timestamp)
            : "",
          kind,
          isRoll: kind === "roll",
          isWhisper: kind === "whisper",
          visible: true,
          contentVisible,
          flavor: contentVisible && !attack ? stripHtml(message.flavor) : "",
          content: contentVisible && !roll && !attack ? stripHtml(message.content) : "",
          roll,
          attack
        };
      });
  }
}
