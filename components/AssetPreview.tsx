import type { Brief } from "../lib/domain/brief";
import { formatEvent } from "../lib/domain/brief";
import type { Content } from "../lib/domain/content";

export function AssetPreview({
  content,
  brief,
}: {
  content: Content;
  brief: Pick<Brief, "title" | "program" | "startsAt" | "timezone">;
}) {
  return (
    <div className="preview">
      <small>Live preview</small>
      <section className="panel">
        {content.kind === "FORM" ? (
          <>
            <h3>{content.title}</h3>
            {content.fields.map((field) => (
              <label key={field.type}>
                {field.type === "EMAIL_CONSENT" ? (
                  <>
                    <input type="checkbox" disabled /> {field.label}
                  </>
                ) : (
                  <>
                    {field.label}
                    <input disabled />
                  </>
                )}
              </label>
            ))}
          </>
        ) : (
          <>
            <em>Connected University</em>
            <h3>{content.headline}</h3>
            {content.kind === "AD" ? (
              <p>{content.description}</p>
            ) : (
              <>
                <strong>
                  {brief.title} · {brief.program}
                </strong>
                <em>{formatEvent(brief)}</em>
                <p>{content.intro}</p>
                <ul>
                  {content.highlights.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </>
            )}
            <span className="badge">{content.cta}</span>
          </>
        )}
      </section>
    </div>
  );
}
