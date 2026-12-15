import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";

/**
 * Checks an admin-edited UI text against the original before it is saved, so
 * an edit can never break a page: the text must be valid ICU and use exactly
 * the same {placeholders} and <tags> as the original.
 */

type Parts = { args: Set<string>; tags: Set<string> };

function collect(elements: MessageFormatElement[], parts: Parts): Parts {
  for (const el of elements) {
    switch (el.type) {
      case TYPE.argument:
      case TYPE.number:
      case TYPE.date:
      case TYPE.time:
        parts.args.add(el.value);
        break;
      case TYPE.select:
      case TYPE.plural:
        parts.args.add(el.value);
        for (const option of Object.values(el.options)) collect(option.value, parts);
        break;
      case TYPE.tag:
        parts.tags.add(el.value);
        collect(el.children, parts);
        break;
      default:
        break;
    }
  }
  return parts;
}

function partsOf(message: string): Parts | null {
  try {
    return collect(parse(message), { args: new Set(), tags: new Set() });
  } catch {
    return null;
  }
}

/** Some texts are read raw (not formatted); compare their {word} tokens literally. */
function rawParts(message: string): Parts {
  return {
    args: new Set([...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1])),
    tags: new Set(),
  };
}

const list = (items: string[], wrap: (s: string) => string) => items.map(wrap).join(", ");

export const MAX_MESSAGE_LENGTH = 2000;

/** Returns a problem to show the admin, or null when the text is safe to save. */
export function checkMessage(value: string, original: string): string | null {
  if (!value.trim()) return "Enter some text, or clear the box to use the original.";
  if (value.length > MAX_MESSAGE_LENGTH) {
    return `Use at most ${MAX_MESSAGE_LENGTH.toLocaleString("en-IN")} characters.`;
  }

  const reference = partsOf(original);
  const parts = reference ? partsOf(value) : rawParts(value);
  if (!parts) {
    return "Check the curly brackets { }: each one must be closed, and a placeholder may only contain its name.";
  }
  const expected = reference ?? rawParts(original);

  const missingArgs = [...expected.args].filter((a) => !parts.args.has(a));
  const extraArgs = [...parts.args].filter((a) => !expected.args.has(a));
  const missingTags = [...expected.tags].filter((t) => !parts.tags.has(t));
  const extraTags = [...parts.tags].filter((t) => !expected.tags.has(t));

  if (missingArgs.length) {
    return `Keep ${list(missingArgs, (a) => `{${a}}`)}: the website fills it in automatically.`;
  }
  if (extraArgs.length) {
    return `Remove ${list(extraArgs, (a) => `{${a}}`)}: there is nothing to fill it with here.`;
  }
  if (missingTags.length) {
    return `Keep the ${list(missingTags, (t) => `<${t}>…</${t}>`)} markers around the same words.`;
  }
  if (extraTags.length) {
    return `Remove ${list(extraTags, (t) => `<${t}>`)}: formatting markers cannot be added here.`;
  }
  return null;
}
