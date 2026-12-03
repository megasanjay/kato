// Natural-language countdown parsing with chrono-node. Runs entirely in the
// browser: "Spring begins on March 20, 2027 at 1:25 PM PDT" becomes a title
// ("Spring begins") and a local date-time for the form.
import * as chrono from "chrono-node";

export interface ParsedCountdown {
  title: string;
  // Local "YYYY-MM-DDTHH:mm", ready for a datetime-local input.
  targetDate: string;
}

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

  const parse = (text: string): ParsedCountdown | null => {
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

  // Server-side parse with an OpenRouter model. Null on any failure so the
  // caller can fall back to `parse`.
  const parseWithAI = async (text: string): Promise<ParsedCountdown | null> => {
    try {
      const result = await $fetch<{
        title: string;
        date: string;
        time: string | null;
        timeZone: string | null;
      }>("/api/countdown/parse", {
        method: "POST",
        body: { text, timeZone: dayjs.tz.guess() },
      });

      const wallTime = `${result.date} ${result.time ?? "00:00"}`;
      // A zone named in the text ("PDT") is converted to the user's local time.
      const target =
        result.time && result.timeZone
          ? dayjs.tz(wallTime, result.timeZone).local()
          : dayjs(wallTime);

      if (!target.isValid()) return null;

      return {
        title: result.title,
        targetDate: target.format("YYYY-MM-DDTHH:mm"),
      };
    } catch {
      return null;
    }
  };

  return { parse, parseWithAI };
};
