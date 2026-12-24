import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findCampaignForIssue,
  parseIssueParam,
  parseNewsletterIssueNumber,
} from "../src/lib/newsletter-issue-number.ts";

// All 37 real campaign names from https://itqan.dev/ar/newsletter (issue 1 -> 37).
const REAL_ARCHIVE_NAMES = [
  "النشرة البريدية الأولى",
  "النشرة البريدية الثانية",
  "النشرة البريدية الثالثة",
  "النشرة البريدية الرابعة",
  "النشرة البريدية الخامسة",
  "النشرة البريدية السادسة",
  "النشرة البريدية السابعة",
  "النشرة البريدية الثامنة",
  "النشرة البريدية التاسعة",
  "النشرة البريدية العاشرة",
  "النشرة البريدية الحادية عشر",
  "النشرة البريدية الثانية عشر",
  "النشرة البريدية الثالثة عشر",
  "النشرة البريدية الرابعة عشر",
  "النشرة البريدية الخامسة عشر",
  "النشرة البريدية السادسة عشر",
  "النشرة البريدية السابعة عشر",
  "النشرة البريدية الثامنة عشر",
  "النشرة البريدية التاسعة عشر",
  "النشرة البريدية العشرون",
  "النشرة البريدية الحادية والعشرون",
  "النشرة البريدية الثانية والعشرون",
  "النشرة البريدية الثالثة والعشرون",
  "النشرة البريدية الرابعة والعشرون",
  "النشرة البريدية الخامسة والعشرون",
  "النشرة البريدية السادسة والعشرون",
  "النشرة البريدية السابعة والعشرون",
  "النشرة البريدية الثامنة والعشرون",
  "النشرة البريدية التاسعة والعشرون",
  "النشرة البريدية الثلاثون",
  "النشرة البريدية الحادية والثلاثون",
  "النشرة البريدية الثانية والثلاثون",
  "النشرة البريدية الثالثة والثلاثون",
  "النشرة البريدية الرابعة والثلاثون",
  "النشرة البريدية الخامسة والثلاثون",
  "النشرة البريدية السادسة والثلاثون",
  "النشرة البريدية السابعة والثلاثون",
];

describe("parseNewsletterIssueNumber", () => {
  it("parses all 37 real live archive campaign names", () => {
    assert.equal(REAL_ARCHIVE_NAMES.length, 37);
    REAL_ARCHIVE_NAMES.forEach((name, idx) => {
      assert.equal(parseNewsletterIssueNumber(name), idx + 1, name);
    });
  });

  it("handles Arabic phrasing, inflection, hamza, taa marbuta, diacritics, and digits", () => {
    assert.equal(parseNewsletterIssueNumber("النشرة الثامنة والثلاثون"), 38);
    assert.equal(parseNewsletterIssueNumber("النشرة الثامنة والثلاثين"), 38);
    assert.equal(parseNewsletterIssueNumber("الثامن والثلاثون"), 38);
    assert.equal(parseNewsletterIssueNumber("الثانية عشرة"), 12);
    assert.equal(parseNewsletterIssueNumber("الثانية عشر"), 12);
    assert.equal(parseNewsletterIssueNumber("الاولى"), 1);
    assert.equal(parseNewsletterIssueNumber("الثامنه والثلاثين"), 38);
    assert.equal(parseNewsletterIssueNumber("العدد 38"), 38);
    assert.equal(parseNewsletterIssueNumber("النشرة ٣٨"), 38);
    assert.equal(
      parseNewsletterIssueNumber("النَّشْرَةُ الـبَرِيدِيَّةُ الثَّامِنَةُ وَالثَّلَاثُونَ"),
      38
    );
    assert.equal(parseNewsletterIssueNumber("العاشرة"), 10);
    assert.equal(parseNewsletterIssueNumber("التسعون"), 90);
    assert.equal(parseNewsletterIssueNumber("التاسعة والتسعون"), 99);
  });

  it("does not misparse misspelled tens as 38 and returns null for non-issue names", () => {
    // "والثلاتون" uses ت instead of ث, so it is not recognized as 30 (currently matches 8 only).
    assert.notEqual(parseNewsletterIssueNumber("الثامنة والثلاتون"), 38);
    assert.equal(parseNewsletterIssueNumber("رسالة اللقاء"), null);
    assert.equal(parseNewsletterIssueNumber(""), null);
  });
});

describe("parseIssueParam", () => {
  it("parses valid Western, Arabic-Indic, Persian, and URL-encoded digits", () => {
    assert.equal(parseIssueParam("37"), 37);
    assert.equal(parseIssueParam("٣٧"), 37);
    assert.equal(parseIssueParam("۳۷"), 37);
    assert.equal(parseIssueParam("%D9%A3%D9%A7"), 37);
  });

  it("rejects zero, non-digits, too-long numbers, and malformed encoding", () => {
    assert.equal(parseIssueParam("0"), null);
    assert.equal(parseIssueParam("abc"), null);
    assert.equal(parseIssueParam("12345"), null);
    assert.equal(parseIssueParam("%E0%A4%A"), null);
  });
});

describe("findCampaignForIssue", () => {
  it("returns the earliest campaign when duplicates match the same issue", () => {
    const later = {
      id: "2",
      name: "النشرة البريدية الحادية والثلاثون",
      created_at: "2026-09-25T10:00:00Z",
      scheduled_for: "2026-09-25T12:00:00Z",
    };
    const earlier = {
      id: "1",
      name: "النشرة البريدية الحادية والثلاثون",
      created_at: "2026-09-24T10:00:00Z",
      scheduled_for: "2026-09-24T12:00:00Z",
    };
    const other = {
      id: "3",
      name: "النشرة البريدية الثلاثون",
      created_at: "2026-09-10T10:00:00Z",
      scheduled_for: "2026-09-10T12:00:00Z",
    };

    assert.equal(findCampaignForIssue([later, other, earlier], 31)?.id, "1");
    assert.equal(findCampaignForIssue([later, other, earlier], 38), null);
  });
});
