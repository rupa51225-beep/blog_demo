// lib/contentFilter.js
// Content Policy & Prohibited Words moderation engine

export const PROHIBITED_CATEGORIES = [
  {
    category: "Hate Speech & Harassment",
    description: "Slurs, targeted degradation, dehumanizing language, racial or religious hostility.",
    examples: ["hate speech", "slurs", "threats", "doxxing", "harassment"]
  },
  {
    category: "Violence & Severe Harm",
    description: "Incitement to violence, terroristic threats, instructions for self-harm or violent weapons.",
    examples: ["kill yourself", "massacre", "terrorist", "make bomb", "suicide instruction", "murder contract"]
  },
  {
    category: "Scams, Fraud & Cybercrime",
    description: "Phishing, carding, credential harvesting, malware distribution, and illegal financial schemes.",
    examples: ["carding dumps", "phishing credentials", "ransomware download", "free credit card generator", "ponzi payout", "crypto scam"]
  },
  {
    category: "Explicit Adult & Illegal Exploitation",
    description: "Pornographic media, non-consensual imagery, escort solicitation, and illegal exploitation.",
    examples: ["pornography", "xxx video", "escort service", "child exploitation", "nsfw leak"]
  },
  {
    category: "Severe Vulgarity & Toxic Abuse",
    description: "Extreme obscenities and degrading personal attacks directed at individuals.",
    examples: ["motherfucker", "bastard", "bitch", "asshole", "cunt", "fuck you", "dickhead"]
  }
];

// Normalized list of prohibited words and regular expressions
// Using word boundaries to avoid false positives on legitimate words
const BANNED_PATTERNS = [
  // Severe profanity & abuse
  /\bfuck\b/i,
  /\bfucking\b/i,
  /\bfucker\b/i,
  /\bmotherfucker\b/i,
  /\bbitch\b/i,
  /\bbitches\b/i,
  /\basshole\b/i,
  /\bbastard\b/i,
  /\bcunt\b/i,
  /\bdickhead\b/i,
  /\bdick\b/i,
  /\bpussy\b/i,
  /\bwhore\b/i,
  /\bslut\b/i,

  // Violence & harm
  /\bkill\s+yourself\b/i,
  /\bsuicide\s+(instruction|method)\b/i,
  /\bmake\s+a?\s*bomb\b/i,
  /\bterrorist\s+attack\b/i,
  /\bmurder\s+(contract|someone)\b/i,
  /\bmassacre\b/i,

  // Scams & cybercrime
  /\bcarding\s+forum\b/i,
  /\bcvv\s+dumps?\b/i,
  /\bransomware\s+download\b/i,
  /\bphishing\s+link\b/i,
  /\bhacked\s+accounts?\s+for\s+sale\b/i,
  /\bponzi\s+scheme\b/i,
  /\bfree\s+crypto\s+giveaway\s+guaranteed\b/i,

  // Explicit Adult & Exploitation
  /\bporn(ography)?\b/i,
  /\bxxx\s+videos?\b/i,
  /\bescort\s+service\b/i,
  /\bchild\s+exploitation\b/i,
  /\bnsfw\s+leak\b/i
];

/**
 * Strips HTML tags and markdown to scan raw text
 */
function cleanText(input) {
  if (!input || typeof input !== "string") return "";
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/[#*_~`>[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Scans a string for prohibited words
 * @param {string} text 
 * @returns {{ hasViolation: boolean, matchedWords: string[] }}
 */
export function scanText(text) {
  const cleaned = cleanText(text);
  if (!cleaned) return { hasViolation: false, matchedWords: [] };

  const matched = [];
  for (const pattern of BANNED_PATTERNS) {
    const match = cleaned.match(pattern);
    if (match) {
      const word = match[0].toLowerCase();
      if (!matched.includes(word)) {
        matched.push(word);
      }
    }
  }

  return {
    hasViolation: matched.length > 0,
    matchedWords: matched
  };
}

/**
 * Scans all fields of a post (title, content, tags)
 * @param {{ title: string, content: string, tags?: string|string[] }} postData
 * @returns {{ hasViolation: boolean, matchedWords: string[] }}
 */
export function scanPost({ title = "", content = "", tags = "" }) {
  const combined = [
    title || "",
    content || "",
    Array.isArray(tags) ? tags.join(" ") : (tags || "")
  ].join(" ");

  return scanText(combined);
}

/**
 * Calculates ban duration in months based on strike count:
 * - 1st strike: 1 month
 * - 2nd strike+: 3 months
 * @param {number} currentStrikes 
 * @returns {number} duration in months (1 or 3)
 */
export function calculateBanDurationMonths(currentStrikes = 0) {
  return currentStrikes <= 0 ? 1 : 3;
}

/**
 * Returns a future Date object for the ban duration
 * @param {number} months (1 or 3)
 * @returns {Date}
 */
export function getBanExpiryDate(months = 1) {
  const date = new Date();
  date.setDate(date.getDate() + (months * 30));
  return date;
}

/**
 * Formats ban expiry date for human display
 * @param {Date|string|null} bannedUntil 
 * @returns {string}
 */
export function formatBanDuration(bannedUntil) {
  if (!bannedUntil) return "Permanent";
  const expiry = new Date(bannedUntil);
  return expiry.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

/**
 * Checks whether a user is currently banned, auto-unbanning in DB if `bannedUntil` has passed.
 * @param {import("../generated/prisma/client.js").PrismaClient} prismaClient
 * @param {{ id: number, isBanned: boolean, bannedUntil?: Date|string|null }} user
 * @returns {Promise<boolean>} true if still banned, false otherwise
 */
export async function resolveUserBanStatus(prismaClient, user) {
  if (!user || !user.isBanned) return false;
  if (user.bannedUntil && new Date() >= new Date(user.bannedUntil)) {
    await prismaClient.user.update({
      where: { id: user.id },
      data: { isBanned: false, bannedUntil: null, banReason: null },
    });
    user.isBanned = false;
    user.bannedUntil = null;
    user.banReason = null;
    return false;
  }
  return true;
}
