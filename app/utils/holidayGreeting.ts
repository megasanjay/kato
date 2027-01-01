import type { Dayjs } from "dayjs";

// Keyed by month and day. Leaves out days whose date depends on a country we
// don't know (e.g. Mother's Day). Each one is shown with an exclamation mark, so
// leave out solemn days too.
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

// Holidays that move each year, listed through 2032. Looked up rather than worked
// out with Intl's calendars, which put some Lunar New Years a day off. Eid follows
// Saudi Arabia's calendar, so it can be a day off elsewhere.
const GREETING_BY_DATE: Partial<Record<string, string>> = {
  "2027-02-06": "Happy Lunar New Year",
  "2027-03-09": "Eid Mubarak",
  "2027-03-22": "Happy Holi",
  "2027-03-28": "Happy Easter",
  "2027-05-16": "Eid Mubarak",
  "2027-10-29": "Happy Diwali",

  "2028-01-26": "Happy Lunar New Year",
  "2028-02-26": "Eid Mubarak",
  "2028-03-11": "Happy Holi",
  "2028-04-16": "Happy Easter",
  "2028-05-05": "Eid Mubarak",
  "2028-10-17": "Happy Diwali",

  "2029-02-13": "Happy Lunar New Year",
  "2029-02-14": "Eid Mubarak",
  "2029-03-01": "Happy Holi",
  "2029-04-01": "Happy Easter",
  "2029-04-24": "Eid Mubarak",
  "2029-11-05": "Happy Diwali",

  "2030-02-03": "Happy Lunar New Year",
  "2030-02-04": "Eid Mubarak",
  "2030-03-20": "Happy Holi",
  "2030-04-13": "Eid Mubarak",
  "2030-04-21": "Happy Easter",
  "2030-10-26": "Happy Diwali",

  "2031-01-23": "Happy Lunar New Year",
  "2031-01-24": "Eid Mubarak",
  "2031-03-09": "Happy Holi",
  "2031-04-02": "Eid Mubarak",
  "2031-04-13": "Happy Easter",
  "2031-11-14": "Happy Diwali",

  "2032-01-14": "Eid Mubarak",
  "2032-02-11": "Happy Lunar New Year",
  "2032-03-22": "Eid Mubarak",
  "2032-03-27": "Happy Holi",
  "2032-03-28": "Happy Easter",
  "2032-11-02": "Happy Diwali",
};

/** The greeting for a holiday or event on the given day, or null on any other day. */
export const holidayGreetingAt = (time: Dayjs): string | null =>
  // Moving holidays win when both fall on one day, e.g. Easter on April 1st.
  GREETING_BY_DATE[time.format("YYYY-MM-DD")] ??
  GREETING_BY_DAY[time.format("MM-DD")] ??
  null;
