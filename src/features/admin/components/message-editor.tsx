"use client";

import { saveMessage } from "../content/actions";
import type { Lang, MessageEntry } from "../content/messages";
import { ActionForm, Field, SubmitButton, textareaClass } from "./form-kit";
import { StatusBadge } from "./status-badge";

const LANG_LABELS: Record<Lang, string> = { en: "English", mr: "Marathi", hi: "Hindi" };

/** Badges summarising a text's state, for list rows. */
export function MessageBadges({ entry }: { entry: MessageEntry }) {
  const edited = (Object.keys(entry.overrides) as Lang[]).map((l) => LANG_LABELS[l]);
  const missing = (["mr", "hi"] as const)
    .filter((l) => !entry.translated[l] && !entry.overrides[l])
    .map((l) => LANG_LABELS[l]);
  return (
    <>
      {edited.length ? (
        <StatusBadge status="active" label={`Edited: ${edited.join(", ")}`} />
      ) : null}
      {missing.length ? <StatusBadge status="draft" label={`No ${missing.join("/")} yet`} /> : null}
    </>
  );
}

/**
 * Edits one website text in all three languages. Clearing a box restores the
 * original text; Marathi/Hindi left empty show the English text.
 */
export function MessageEditor({ entry }: { entry: MessageEntry }) {
  const rows = Math.min(8, Math.max(2, Math.ceil(entry.shipped.en.length / 70)));
  return (
    <ActionForm action={saveMessage} className="space-y-4">
      <input type="hidden" name="id" value={entry.id} />
      {(["en", "mr", "hi"] as const).map((lang) => {
        const override = entry.overrides[lang];
        const shipped = entry.translated[lang] ? entry.shipped[lang] : "";
        return (
          <Field
            key={lang}
            name={`value.${lang}`}
            label={LANG_LABELS[lang]}
            hint={
              override !== undefined
                ? shipped
                  ? `Edited. Original: “${shipped}”. Clear the box to restore it.`
                  : "Edited. Clear the box to show the English text instead."
                : lang !== "en" && !shipped
                  ? "Not translated yet; visitors see the English text."
                  : undefined
            }
          >
            {(p) => (
              <textarea
                {...p}
                lang={lang}
                rows={rows}
                maxLength={2000}
                defaultValue={override ?? shipped}
                placeholder={lang === "en" ? undefined : entry.shipped.en}
                className={textareaClass}
              />
            )}
          </Field>
        );
      })}
      <p className="text-xs text-muted-foreground">
        Keep anything in curly brackets, such as {"{year}"}, exactly as it is: the website fills it
        in.
      </p>
      <div className="flex justify-end">
        <SubmitButton>Save text</SubmitButton>
      </div>
    </ActionForm>
  );
}
