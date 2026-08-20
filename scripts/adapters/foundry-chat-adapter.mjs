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

function stripHtml(value) {
  const html = String(value ?? "");
  if (globalThis.DOMParser) {
    return normalizeText(new DOMParser().parseFromString(html, "text/html").body.textContent);
  }
  return normalizeText(html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">"));
}

function messageKind(message) {
  const isRoll = Boolean(message.isRoll || message.rolls?.length);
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

export class FoundryChatAdapter {
  constructor({ messages = globalThis.game?.messages, limit = 60 } = {}) {
    this.messages = messages;
    this.limit = limit;
  }

  listMessages() {
    return collectionValues(this.messages)
      .filter((message) => message.visible !== false)
      .slice(-this.limit)
      .map((message) => {
        const contentVisible = message.isContentVisible !== false;
        const kind = messageKind(message);
        const roll = contentVisible ? rollSummary(message) : null;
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
          flavor: contentVisible ? stripHtml(message.flavor) : "",
          content: contentVisible && !roll ? stripHtml(message.content) : "",
          roll
        };
      });
  }
}
