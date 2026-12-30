import { countChars } from "../lib/domain/compliance";
import { consentField, type Content } from "../lib/domain/content";
import { channels } from "../lib/domain/plan";

export function ContentFields({
  content,
  onChange,
}: {
  content: Content;
  onChange: (value: Content) => void;
}) {
  function field(
    label: string,
    value: string,
    update: (value: string) => void,
    limit?: number,
  ) {
    return (
      <label key={label}>
        {label}{" "}
        {limit && (
          <span>
            {countChars(value)} / {limit}
          </span>
        )}
        <textarea
          rows={2}
          value={value}
          onChange={(event) => update(event.target.value)}
        />
      </label>
    );
  }
  if (content.kind === "FORM") {
    const hasConsent = content.fields.some(
      (item) => item.type === "EMAIL_CONSENT",
    );

    return (
      <>
        {field("Form title", content.title, (title) =>
          onChange({ ...content, title }),
        )}
        {content.fields.map((item) =>
          field(
            item.type.replaceAll("_", " ") + " label",
            item.label,
            (label) =>
              onChange({
                ...content,
                fields: content.fields.map((current) =>
                  current === item ? { ...item, label } : current,
                ),
              }),
          ),
        )}
        <button
          type="button"
          className="secondary"
          onClick={() =>
            onChange({
              ...content,
              fields: hasConsent
                ? content.fields.filter((item) => item.type !== "EMAIL_CONSENT")
                : [...content.fields, consentField],
            })
          }
        >
          {hasConsent ? "Remove" : "Restore"} email consent
        </button>
      </>
    );
  }
  const limits = content.kind === "AD" ? channels[content.channel] : undefined;

  return (
    <>
      {field(
        "Headline",
        content.headline,
        (headline) => onChange({ ...content, headline }),
        limits?.headline,
      )}
      {content.kind === "AD" ? (
        field(
          "Description",
          content.description,
          (description) => onChange({ ...content, description }),
          limits?.description,
        )
      ) : (
        <>
          {field("Introduction", content.intro, (intro) =>
            onChange({ ...content, intro }),
          )}
          {content.highlights.map((item, index) =>
            field("Highlight " + (index + 1), item, (value) =>
              onChange({
                ...content,
                highlights: content.highlights.map((text, i) =>
                  i === index ? value : text,
                ),
              }),
            ),
          )}
        </>
      )}
      {field("Call to action", content.cta, (cta) =>
        onChange({ ...content, cta }),
      )}
    </>
  );
}
