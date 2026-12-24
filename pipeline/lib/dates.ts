import { stripAccents } from "./text.ts";

const MONTHS: [RegExp, number][] = [
  [/^(jan|janv)/, 1],
  [/^(feb|fev)/, 2],
  [/^(mar)/, 3],
  [/^(apr|avr)/, 4],
  [/^(may|mai)/, 5],
  [/^(jun|juin)/, 6],
  [/^(jul|juil)/, 7],
  [/^(aug|aou)/, 8],
  [/^(sep)/, 9],
  [/^(oct)/, 10],
  [/^(nov)/, 11],
  [/^(dec)/, 12],
];

/** English or French month name, full or shortened. */
export function monthNumber(word: string): number | undefined {
  const w = stripAccents(word).toLowerCase();
  return MONTHS.find(([re]) => re.test(w))?.[1];
}

export const MONTH_WORDS =
  "jan(?:uary|v(?:ier)?)?|feb(?:ruary)?|f[ée]v(?:r(?:ier)?)?|mar(?:ch|s)?|apr(?:il)?|avr(?:il)?|may|mai|june?|juin|july?|juil(?:let)?|aug(?:ust)?|ao[uû]t|sept?(?:ember|embre)?|oct(?:ober|obre)?|nov(?:ember|embre)?|d[ée]c(?:ember|embre)?";
