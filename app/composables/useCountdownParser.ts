// Natural-language countdown parsing: an AI model on the server, with
// chrono-node in the browser as the fallback. "Spring begins on March 20, 2027 at 1:25 PM PDT" becomes a title
// ("Spring begins") and a local date-time for the form.
import * as chrono from "chrono-node";

export interface ParsedCountdown {
  title: string;
  // Local "YYYY-MM-DDTHH:mm", ready for a datetime-local input.
  targetDate: string;
}

/** Which parser read the text: the server's AI model or chrono-node in the browser. */
export type CountdownParseSource = "ai" | "local";

// Words left dangling at the ends of the title once the date text is removed.
const EDGE_FILLER =
  /^(?:on|at|in|by|is|are|begins?|starts?|until|till|due)\b\s*|\s*\b(?:on|at|in|by|is|are|begins?|starts?|until|till|due)$/i;

const cleanTitle = (text: string, results: chrono.ParsedResult[]) => {
  let title = text;

  // Cut every date match, last first so earlier indexes stay valid.
  for (const result of [...results].sort((a, b) => b.index - a.index)) {
    title =
      title.slice(0, result.index) +
      " " +
      title.slice(result.index + result.text.length);
  }

  title = title.replace(/[()[\]{}]/g, " ").replace(/\s+/g, " ");

  let previous;
  do {
    previous = title;
    title = title
      .trim()
      .replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, "")
      .replace(EDGE_FILLER, "");
  } while (title !== previous);

  return title;
};

export const useCountdownParser = () => {
  const dayjs = useDayjs();

  // Only finds one event: chrono sees dates, not which text belongs to each.
  const parseLocally = (text: string): ParsedCountdown | null => {
    const results = chrono.parse(text, new Date(), { forwardDate: true });
    const first = results[0];
    if (!first) return null;

    let target = dayjs(first.date());

    // chrono assumes noon when no time is given; a countdown should start the day.
    if (!first.start.isCertain("hour")) target = target.startOf("day");

    return {
      title: cleanTitle(text, results),
      targetDate: target.format("YYYY-MM-DDTHH:mm"),
    };
  };

  // Server-side parse with an OpenRouter model. Empty on any failure so the
  // caller can fall back to `parseLocally`.
  const parseWithAI = async (text: string): Promise<ParsedCountdown[]> => {
    try {
      const { events } = await $fetch<{
        events: {
          title: string;
          date: string;
          time: string | null;
          timeZone: string | null;
        }[];
      }>("/api/countdown/parse", {
        method: "POST",
        body: { text, timeZone: dayjs.tz.guess() },
      });

      return events.flatMap(({ title, date, time, timeZone }) => {
        const wallTime = `${date} ${time ?? "00:00"}`;
        // A zone named in the text ("PDT") is converted to the user's local time.
        const target =
          time && timeZone
            ? dayjs.tz(wallTime, timeZone).local()
            : dayjs(wallTime);

        return target.isValid()
          ? [{ title, targetDate: target.format("YYYY-MM-DDTHH:mm") }]
          : [];
      });
    } catch {
      return [];
    }
  };

  /** Finds the events in the text and says which parser read it. */
  const parse = async (
    text: string,
  ): Promise<{ events: ParsedCountdown[]; source: CountdownParseSource }> => {
    const events = await parseWithAI(text);
    if (events.length > 0) return { events, source: "ai" };

    const local = parseLocally(text);
    return { events: local ? [local] : [], source: "local" };
  };

  return { parse };
};
