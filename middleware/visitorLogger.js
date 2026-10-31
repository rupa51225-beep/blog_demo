import prisma from '../lib/prisma.js';

// ── Helpers ──────────────────────────────────────────────────────────────────

function parseDevice(ua) {
  if (/tablet|ipad|playbook|silk/i.test(ua)) return 'Tablet';
  if (/mobile|android|iphone|ipod|blackberry|opera mini|iemobile|wpdesktop/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

function parseBrowser(ua) {
  if (/edg\//i.test(ua))       return 'Edge';
  if (/opr\//i.test(ua))       return 'Opera';
  if (/chrome\//i.test(ua))    return 'Chrome';
  if (/firefox\//i.test(ua))   return 'Firefox';
  if (/safari\//i.test(ua))    return 'Safari';
  if (/msie|trident/i.test(ua)) return 'IE';
  return 'Unknown';
}

function parseOS(ua) {
  if (/windows nt/i.test(ua))  return 'Windows';
  if (/mac os x/i.test(ua))    return 'macOS';
  if (/android/i.test(ua))     return 'Android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
  if (/linux/i.test(ua))       return 'Linux';
  return 'Unknown';
}

// ── Paths to skip (static assets, admin panel itself, internal APIs) ─────────
const SKIP_PREFIXES = ['/css', '/js', '/images', '/uploads', '/favicon', '/admin', '/api', '/visitor-activity'];
const SKIP_EXTENSIONS = ['.ico', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.woff', '.woff2', '.ttf', '.map'];

// ── Middleware ────────────────────────────────────────────────────────────────
const visitorLogger = async (req, res, next) => {
  next(); // always call next immediately — don't block the request

  try {
    const p = req.path;

    // Skip static assets and admin routes
    if (SKIP_PREFIXES.some(prefix => p.startsWith(prefix))) return;
    if (SKIP_EXTENSIONS.some(ext => p.endsWith(ext))) return;
    // Skip non-GET requests (forms, API calls)
    if (req.method !== 'GET') return;

    const ua = req.headers['user-agent'] || '';
    const ip =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'Unknown';

    await prisma.visitorLog.create({
      data: {
        ip,
        method:    req.method,
        path:      p,
        device:    parseDevice(ua),
        os:        parseOS(ua),
        browser:   parseBrowser(ua),
        userAgent: ua.substring(0, 500),
      },
    });
  } catch (_err) {
    // Silent — never crash the app because of logging
  }
};

export default visitorLogger;
