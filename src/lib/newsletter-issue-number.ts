/**
 * Pure parser for newsletter issue numbers in MailerLite campaign names and URL params.
 * Kept dependency-free with erasable TypeScript syntax so Node's test runner can import it directly.
 */

const DIACRITICS_AND_TATWEEL = /[\u064B-\u0652\u0670\u0640]/g;
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g;
const PERSIAN_DIGITS = /[\u06F0-\u06F9]/g;
const TOKEN_SPLIT = /[\s\-–—_|:،,.]+/;
const ISSUE_PARAM_PATTERN = /^[0-9\u0660-\u0669\u06F0-\u06F9]{1,4}$/;

const UNITS: Record<string, number> = {
  اول: 1,
  اولي: 1,
  حادي: 1,
  حاديه: 1,
  ثاني: 2,
  ثانيه: 2,
  ثالث: 3,
  ثالثه: 3,
  رابع: 4,
  رابعه: 4,
  خامس: 5,
  خامسه: 5,
  سادس: 6,
  سادسه: 6,
  سابع: 7,
  سابعه: 7,
  ثامن: 8,
  ثامنه: 8,
  تاسع: 9,
  تاسعه: 9,
  عاشر: 10,
  عاشره: 10,
};

const TEEN_MARKERS = new Set(["عشر", "عشره"]);

const TENS: Record<string, number> = {
  عشرون: 20,
  عشرين: 20,
  ثلاثون: 30,
  ثلاثين: 30,
  اربعون: 40,
  اربعين: 40,
  خمسون: 50,
  خمسين: 50,
  ستون: 60,
  ستين: 60,
  سبعون: 70,
  سبعين: 70,
  ثمانون: 80,
  ثمانين: 80,
  تسعون: 90,
  تسعين: 90,
};

function toWesternDigits(text: string): string {
  return text
    .replace(ARABIC_INDIC_DIGITS, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(PERSIAN_DIGITS, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function normalizeArabicText(text: string): string {
  return toWesternDigits(text)
    .replace(DIACRITICS_AND_TATWEEL, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

function isKnownWord(word: string): boolean {
  return word in UNITS || TEEN_MARKERS.has(word) || word in TENS;
}

function stripLeadingAl(word: string): string {
  return word.startsWith("ال") ? word.slice(2) : word;
}

function normalizeToken(raw: string): string {
  const withoutAl = stripLeadingAl(raw);
  if (isKnownWord(withoutAl)) {
    return withoutAl;
  }

  if (raw.startsWith("و")) {
    const withoutWa = stripLeadingAl(raw.slice(1));
    if (isKnownWord(withoutWa)) {
      return withoutWa;
    }
  }

  return withoutAl;
}

function parseArabicOrdinalWords(normalized: string): number | null {
  const tokens = normalized
    .split(TOKEN_SPLIT)
    .filter(Boolean)
    .map(normalizeToken);

  for (let i = 0; i < tokens.length; i += 1) {
    const word = tokens[i];

    if (word in UNITS) {
      const unit = UNITS[word];
      if (unit === 10) {
        return 10;
      }

      const next = tokens[i + 1];
      if (next !== undefined && TEEN_MARKERS.has(next)) {
        return unit + 10;
      }
      if (next !== undefined && next in TENS) {
        return unit + TENS[next];
      }
      return unit;
    }

    if (word in TENS) {
      return TENS[word];
    }
  }

  return null;
}

/** Extract issue number from a campaign name (Arabic ordinal words first, then digits). */
export function parseNewsletterIssueNumber(name: string): number | null {
  const normalized = normalizeArabicText(name);
  if (!normalized) {
    return null;
  }

  const fromWords = parseArabicOrdinalWords(normalized);
  if (fromWords !== null) {
    return fromWords;
  }

  const match = normalized.match(/\d+/);
  if (!match) {
    return null;
  }

  const value = Number(match[0]);
  return value >= 1 && value <= 9999 ? value : null;
}

/** Parse a URL `[issue]` segment: 1-4 Western, Arabic-Indic, or Persian digits, value >= 1. */
export function parseIssueParam(param: string): number | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(param);
  } catch {
    return null;
  }

  if (!ISSUE_PARAM_PATTERN.test(decoded)) {
    return null;
  }

  const value = Number(toWesternDigits(decoded));
  return value >= 1 ? value : null;
}

function timestampOf(campaign: {
  created_at: string;
  scheduled_for: string | null;
}): number {
  const raw = campaign.scheduled_for ?? campaign.created_at;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
}

/** Find the earliest campaign matching issue N by parsed name. */
export function findCampaignForIssue<
  T extends {
    id: string;
    name: string;
    created_at: string;
    scheduled_for: string | null;
  },
>(campaigns: T[], issue: number): T | null {
  let earliest: T | null = null;
  let earliestTime = Number.POSITIVE_INFINITY;

  for (const campaign of campaigns) {
    if (parseNewsletterIssueNumber(campaign.name) !== issue) {
      continue;
    }

    if (earliest === null) {
      earliest = campaign;
      earliestTime = timestampOf(campaign);
      continue;
    }

    const time = timestampOf(campaign);
    if (time < earliestTime) {
      earliest = campaign;
      earliestTime = time;
    }
  }

  return earliest;
}
