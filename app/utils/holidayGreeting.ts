import type { Dayjs } from "dayjs";

// Keyed by month and day. Only days with a fixed date, since others either move
// each year (e.g. Easter) or depend on a country we don't know (e.g. Mother's
// Day). Each one is shown with an exclamation mark, so leave out solemn days.
const GREETING_BY_DAY: Partial<Record<string, string>> = {
  "01-01": "Happy New Year",
  "02-14": "Happy Valentine's Day",
  "03-08": "Happy International Women's Day",
  "03-14": "Happy Pi Day",
  "03-17": "Happy St. Patrick's Day",
  "03-20": "Happy International Day of Happiness",
  "04-01": "Happy April Fools' Day",
  "04-22": "Happy Earth Day",
  "05-01": "Happy May Day",
  "05-04": "May the 4th be with you",
  "05-20": "Happy World Bee Day",
  "06-08": "Happy World Oceans Day",
  "06-21": "Happy World Music Day",
  "07-30": "Happy International Friendship Day",
  "08-19": "Happy World Photography Day",
  "09-21": "Happy International Day of Peace",
  "10-01": "Happy International Coffee Day",
  "10-04": "Happy World Animal Day",
  "10-05": "Happy World Teachers' Day",
  "10-31": "Happy Halloween",
  "11-13": "Happy World Kindness Day",
  "11-19": "Happy International Men's Day",
  "12-24": "Happy Christmas Eve",
  "12-25": "Merry Christmas",
  "12-26": "Happy Boxing Day",
  "12-31": "Happy New Year's Eve",
};

/** The greeting for a holiday or event on the given day, or null on any other day. */
export const holidayGreetingAt = (time: Dayjs): string | null =>
  GREETING_BY_DAY[time.format("MM-DD")] ?? null;
