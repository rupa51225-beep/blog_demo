import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  scanText,
  scanPost,
  calculateBanDurationMonths,
  formatBanDuration,
  resolveUserBanStatus,
} from "../lib/contentFilter.js";
import { saveImageIfBase64 } from "../lib/imageUploadHelper.js";
import { enrichPost } from "../lib/postHelper.js";
import {
  detectMyanmarOperator,
  getPhoneInfo,
  validateAndFormatPhone,
} from "../lib/phoneHelper.js";
import { registerSchema, loginSchema } from "../controller/authcontroller.js";

describe("contentFilter", () => {
  it("allows clean text without violations", () => {
    const result = scanText("Building a clean Express and Prisma blog app.");
    assert.equal(result.hasViolation, false);
    assert.deepEqual(result.matchedWords, []);
  });

  it("handles empty, null, and non-string inputs safely", () => {
    assert.deepEqual(scanText(""), { hasViolation: false, matchedWords: [] });
    assert.deepEqual(scanText(null), { hasViolation: false, matchedWords: [] });
    assert.deepEqual(scanText(12345), { hasViolation: false, matchedWords: [] });
  });

  it("strips HTML and markdown before detecting prohibited words", () => {
    const result = scanText("<p>This is a **ponzi** <em>scheme</em> test</p>");
    assert.equal(result.hasViolation, true);
    assert.ok(result.matchedWords.includes("ponzi scheme"));
  });

  it("scans title, content, and tags together in scanPost", () => {
    const clean = scanPost({
      title: "Node.js Tips",
      content: "<p>Use node:test for fast unit tests.</p>",
      tags: ["nodejs", "testing"],
    });
    assert.equal(clean.hasViolation, false);

    const flagged = scanPost({
      title: "Normal Title",
      content: "<p>Normal body</p>",
      tags: ["general", "ransomware download"],
    });
    assert.equal(flagged.hasViolation, true);
    assert.ok(flagged.matchedWords.includes("ransomware download"));
  });

  it("calculates 1 month ban on first strike and 3 months on repeat strikes", () => {
    assert.equal(calculateBanDurationMonths(0), 1);
    assert.equal(calculateBanDurationMonths(1), 3);
    assert.equal(calculateBanDurationMonths(5), 3);
  });

  it("formats permanent vs dated ban durations", () => {
    assert.equal(formatBanDuration(null), "Permanent");
    const formatted = formatBanDuration("2026-12-25T00:00:00Z");
    assert.ok(formatted.includes("2026"));
  });
});

describe("enrichPost", () => {
  it("returns null/undefined unchanged when post is falsy", () => {
    assert.equal(enrichPost(null), null);
    assert.equal(enrichPost(undefined), undefined);
  });

  it("computes approved coffee tips, reactions, comments, bookmarks, and reading time", () => {
    const post = {
      id: 10,
      content: Array.from({ length: 250 }, () => "word").join(" "),
      coffeeTips: [
        { id: 1, senderId: 7, status: "APPROVED" },
        { id: 2, senderId: 8, status: "PENDING" },
        { id: 3, senderId: 9, status: "REJECTED" },
      ],
      reactions: [
        { type: "LIKE", count: 3, authorId: 7 },
        { type: "LIKE", count: 1, authorId: 11 },
        { type: "REPOST", count: 1, authorId: 7 },
      ],
      _count: { comments: 4 },
    };

    const enriched = enrichPost(post, 7, new Set([10]));
    assert.equal(enriched.totalCoffees, 1);
    assert.equal(enriched.hasGivenCoffee, true);
    assert.equal(enriched.clapCount, 4);
    assert.equal(enriched.isClapped, true);
    assert.equal(enriched.repostCount, 1);
    assert.equal(enriched.isReposted, true);
    assert.equal(enriched.commentCount, 4);
    assert.equal(enriched.isBookmarked, true);
    assert.equal(enriched.readingTime, 2);
  });

  it("falls back to _count.reactions when reactions array is empty", () => {
    const post = {
      id: 11,
      content: "Short post",
      reactions: [],
      _count: { reactions: 9, comments: 0 },
    };
    const enriched = enrichPost(post, null, null);
    assert.equal(enriched.clapCount, 9);
    assert.equal(enriched.readingTime, 1);
  });
});

describe("phoneHelper", () => {
  it("detects Myanmar operators and international numbers", () => {
    assert.equal(detectMyanmarOperator("9791234567"), "ATOM");
    assert.equal(detectMyanmarOperator("9989060065"), "Ooredoo");
    assert.equal(detectMyanmarOperator("9691234567"), "Mytel");
    assert.equal(detectMyanmarOperator("9251234567"), "MPT");

    const intl = validateAndFormatPhone("+66 81 234 5678");
    assert.equal(intl.isValid, true);
    assert.equal(intl.country, "Thailand");
    assert.equal(intl.formatted, "+66812345678");
  });

  it("rejects malformed or too-short phone numbers", () => {
    assert.equal(getPhoneInfo("123").isValid, false);
    assert.equal(getPhoneInfo("09111234567").isValid, false);
  });
});

describe("auth validation schemas", () => {
  it("accepts valid registration payload and normalizes email", () => {
    const res = registerSchema.safeParse({
      email: "  Alice@Example.com ",
      password: "Password123",
      phone: "09791234567",
      terms: "accepted",
    });
    assert.equal(res.success, true);
    assert.equal(res.data.email, "alice@example.com");
  });

  it("rejects short passwords, invalid emails, and missing terms", () => {
    assert.equal(
      registerSchema.safeParse({
        email: "not-an-email",
        password: "Password123",
        phone: "09791234567",
        terms: "accepted",
      }).success,
      false
    );
    assert.equal(
      registerSchema.safeParse({
        email: "alice@example.com",
        password: "short",
        phone: "09791234567",
        terms: "accepted",
      }).success,
      false
    );
    assert.equal(
      registerSchema.safeParse({
        email: "alice@example.com",
        password: "Password123",
        phone: "09791234567",
        terms: "",
      }).success,
      false
    );
  });

  it("validates loginSchema required fields", () => {
    assert.equal(loginSchema.safeParse({ email: "user1", password: "secret" }).success, true);
    assert.equal(loginSchema.safeParse({ email: "", password: "secret" }).success, false);
    assert.equal(loginSchema.safeParse({ email: "user1", password: "" }).success, false);
  });
});

describe("imageUploadHelper", () => {
  it("passes through safe /uploads/ and http(s) URLs and rejects unsafe strings", () => {
    assert.equal(saveImageIfBase64(" /uploads/pic.png "), "/uploads/pic.png");
    assert.equal(saveImageIfBase64("https://example.com/a.jpg"), "https://example.com/a.jpg");
    assert.equal(saveImageIfBase64("javascript:alert(1)"), null);
    assert.equal(saveImageIfBase64("data:image/svg+xml;base64,PHN2Zz4="), null);
    assert.equal(saveImageIfBase64(null), null);
  });
});

describe("resolveUserBanStatus", () => {
  it("returns false for unbanned users and auto-unbans expired bans", async () => {
    let updated = false;
    const mockPrisma = {
      user: {
        async update() {
          updated = true;
        },
      },
    };

    assert.equal(await resolveUserBanStatus(mockPrisma, null), false);
    assert.equal(await resolveUserBanStatus(mockPrisma, { id: 1, isBanned: false }), false);

    const expiredUser = { id: 2, isBanned: true, bannedUntil: new Date(Date.now() - 60_000), banReason: "test" };
    assert.equal(await resolveUserBanStatus(mockPrisma, expiredUser), false);
    assert.equal(updated, true);
    assert.equal(expiredUser.isBanned, false);

    const activeUser = { id: 3, isBanned: true, bannedUntil: new Date(Date.now() + 60_000) };
    assert.equal(await resolveUserBanStatus(mockPrisma, activeUser), true);
  });
});
