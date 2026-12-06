const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const normalizeLocalHost = (host) => {
  if (process.env.NODE_ENV === "production") return host;
  return host
    .replace(/^127\.0\.0\.1(?=:|$)/, "localhost")
    .replace(/^\[::1\](?=:|$)/, "localhost");
};

/**
 * Same-origin defense-in-depth middleware for state-changing requests.
 * Verifies Origin (or Referer when Origin is absent/"null") matches Host/X-Forwarded-Host.
 */
export function csrfOriginCheck(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  const referer = req.get("referer");

  const allowedHosts = new Set();
  for (const raw of [req.get("host"), req.get("x-forwarded-host")]) {
    if (!raw) continue;
    for (const part of raw.split(",")) {
      const trimmed = part.trim().toLowerCase();
      if (trimmed) allowedHosts.add(trimmed);
    }
  }
  if (allowedHosts.size === 0) return next();

  const normalizedAllowed = new Set([...allowedHosts].map(normalizeLocalHost));

  const matchesHost = (urlStr) => {
    try {
      const parsedHost = normalizeLocalHost(new URL(urlStr).host.toLowerCase());
      return normalizedAllowed.has(parsedHost);
    } catch {
      return false;
    }
  };

  if (origin && origin !== "null" && !matchesHost(origin)) {
    return res.status(403).send("Forbidden: Cross-origin request blocked.");
  }
  if ((!origin || origin === "null") && referer && !matchesHost(referer)) {
    return res.status(403).send("Forbidden: Cross-origin referer blocked.");
  }
  return next();
}
