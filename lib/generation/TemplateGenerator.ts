import type { Brief } from "../domain/brief";
import { countChars } from "../domain/compliance";
import {
  channelSchema,
  consentField,
  type Content,
  type Slot,
} from "../domain/content";
import { channels } from "../domain/plan";

export interface ContentGenerator {
  generate(brief: Brief, slot: Slot, variantIndex: number): Promise<Content>;
}

export class TemplateGenerator implements ContentGenerator {
  async generate(
    brief: Brief,
    slot: Slot,
    variantIndex: number,
  ): Promise<Content> {
    const alternate = variantIndex % 2 === 1;
    const cta = alternate ? "Reserve my place" : "Register now";
    if (slot === "FORM") {
      return {
        kind: "FORM",
        title: alternate ? "Save your seat" : "Event registration",
        fields: [
          { type: "NAME", label: alternate ? "Your name" : "Full name" },
          { type: "EMAIL", label: alternate ? "Your email" : "Email address" },
          consentField,
        ],
      };
    }
    if (slot === "LANDING") {
      return {
        kind: "LANDING",
        headline: alternate ? "Discover " + brief.program : brief.title,
        intro: alternate
          ? "Bring your questions to our " + brief.eventType + "."
          : "Join our " + brief.eventType + " for " + brief.audience + ".",
        highlights: alternate
          ? ["Discuss study options", "Explore next steps"]
          : ["Get a program overview", "Ask about admissions"],
        cta,
      };
    }
    const channel = channelSchema.parse(slot.slice(3));
    const config = channels[channel];
    const headline = (alternate ? "Discover " : "Explore ") + brief.program;
    const description = alternate
      ? "Bring your questions about " +
        brief.program +
        " to our " +
        brief.eventType +
        "."
      : config.lead +
        ". Join our " +
        brief.program +
        " " +
        brief.eventType +
        ".";

    return {
      kind: "AD",
      channel,
      cta,
      headline:
        countChars(headline) <= config.headline
          ? headline
          : alternate
            ? "Meet Our University"
            : "Explore Our Programs",
      description:
        countChars(description) <= config.description
          ? description
          : alternate
            ? "Join our event and ask about study options."
            : config.lead + ". Register for our event.",
    };
  }
}
