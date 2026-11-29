import { isIpBlocked, logSecurityEvent } from '../services/securityService.js';

// Login attempt tracker for brute-force protection
// Map<IP, { count: number, lockedUntil: number }>
const loginAttempts = new Map();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

const escapeHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Get accurate client IP address.
 * Relies on Express req.ip (which respects `trust proxy` when configured)
 * rather than blindly trusting spoofable X-Forwarded-For headers.
 */
export const getClientIp = (req) => {
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
};

/**
 * Check if IP is currently rate-limited on login
 */
export const checkLoginRateLimit = (ip) => {
  const record = loginAttempts.get(ip);
  if (!record) return { isLocked: false };

  if (record.lockedUntil && Date.now() < record.lockedUntil) {
    const minutesLeft = Math.ceil((record.lockedUntil - Date.now()) / (60 * 1000));
    return {
      isLocked: true,
      minutesLeft,
      reason: `Too many failed login attempts. Temporarily locked for ${minutesLeft} more minute(s).`,
    };
  }

  // Lock expired
  if (record.lockedUntil && Date.now() >= record.lockedUntil) {
    loginAttempts.delete(ip);
  }

  return { isLocked: false };
};

/**
 * Record a failed login attempt
 */
export const recordFailedLogin = async (req, email) => {
  const ip = getClientIp(req);
  const record = loginAttempts.get(ip) || { count: 0, lockedUntil: 0 };
  record.count += 1;

  if (record.count >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    loginAttempts.set(ip, record);

    await logSecurityEvent({
      eventType: 'Suspicious Login',
      actionTaken: 'User Account / IP Locked',
      sourceIp: ip,
      targetUser: email || 'Unknown',
      path: '/auth/login',
      severity: 'Critical',
      details: `Brute force alert: ${MAX_FAILED_ATTEMPTS} consecutive failed login attempts detected. IP locked for 15 minutes.`,
    });
  } else {
    loginAttempts.set(ip, record);

    await logSecurityEvent({
      eventType: 'Failed Login',
      actionTaken: 'Login Attempt Blocked',
      sourceIp: ip,
      targetUser: email || 'Unknown',
      path: '/auth/login',
      severity: record.count > 2 ? 'High' : 'Medium',
      details: `Failed credentials check (${record.count}/${MAX_FAILED_ATTEMPTS} attempts)`,
    });
  }
};

/**
 * Reset failed attempts on successful login
 */
export const resetLoginAttempts = (ip) => {
  loginAttempts.delete(ip);
};

// Regex patterns for Web Application Firewall (WAF)
const SQLI_PATTERN = /(\b(union\s+select|select\s+.*\s+from|insert\s+into|delete\s+from|drop\s+table)\b|'\s*or\s*'?[0-9]'?='?[0-9]|--\s*$)/i;
const XSS_PATTERN = /<script\b[^>]*>([\s\S]*?)<\/script>|javascript:\s*|on(load|error|click|mouseover)\s*=/i;
const PATH_TRAVERSAL_PATTERN = /(\.\.[\/\\]){2,}/;

/**
 * Main Firewall & Threat Detection Middleware
 */
export const firewallMiddleware = async (req, res, next) => {
  const clientIp = getClientIp(req);

  // 1. Check IP blocklist
  try {
    const blocked = await isIpBlocked(clientIp);
    if (blocked) {
      // Return 403 Security Screen
      return res.status(403).send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <title>403 — Access Blocked by Security Firewall</title>
          <style>
            body { background: #0d1117; color: #c9d1d9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
            .card { background: #161b22; border: 1px solid #f85149; border-radius: 14px; max-width: 520px; width: 100%; padding: 36px; box-shadow: 0 20px 50px rgba(248,81,73,0.15); text-align: center; }
            .icon { font-size: 3rem; color: #f85149; margin-bottom: 16px; }
            h1 { font-size: 1.4rem; color: #f85149; margin: 0 0 12px; font-weight: 700; }
            p { font-size: 0.92rem; color: #8b949e; line-height: 1.5; margin: 0 0 20px; }
            .ip-badge { display: inline-block; background: rgba(248,81,73,0.15); border: 1px solid rgba(248,81,73,0.3); color: #f85149; padding: 6px 14px; border-radius: 8px; font-family: monospace; font-size: 0.88rem; margin-bottom: 24px; }
            .btn { display: inline-block; padding: 10px 20px; background: #21262d; border: 1px solid #30363d; border-radius: 8px; color: #c9d1d9; text-decoration: none; font-size: 0.85rem; font-weight: 600; }
            .btn:hover { background: #30363d; color: #fff; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">🛡️</div>
            <h1>Access Denied by Firewall</h1>
            <p>Your IP address has been flagged for security violations and access to this application is currently blocked by the security firewall rule.</p>
            <div class="ip-badge">Source IP: ${escapeHtml(clientIp)}</div>
            <div>
              <a href="mailto:admin@poullsblog.com" class="btn">Contact Administrator</a>
            </div>
          </div>
        </body>
        </html>
      `);
    }
  } catch (err) {
    console.error('Firewall check error:', err.message);
  }

  // 2. WAF Threat Inspection on query params
  const queryString = req.url.includes('?') ? req.url.split('?')[1] : '';
  let decodedQuery = '';
  try {
    decodedQuery = decodeURIComponent(queryString || '');
  } catch (_) {
    decodedQuery = queryString || '';
  }

  let threatDetected = null;
  if (SQLI_PATTERN.test(decodedQuery)) {
    threatDetected = { type: 'SQL Injection Probe', severity: 'Critical' };
  } else if (XSS_PATTERN.test(decodedQuery)) {
    threatDetected = { type: 'XSS Injection Probe', severity: 'High' };
  } else if (PATH_TRAVERSAL_PATTERN.test(decodedQuery) || PATH_TRAVERSAL_PATTERN.test(req.path)) {
    threatDetected = { type: 'Path Traversal Probe', severity: 'High' };
  }

  if (threatDetected) {
    await logSecurityEvent({
      eventType: 'Malicious Payload',
      actionTaken: 'Threat Blocked by WAF',
      sourceIp: clientIp,
      targetUser: req.session?.username || null,
      path: req.originalUrl,
      severity: threatDetected.severity,
      details: `${threatDetected.type} pattern detected in request: ${decodedQuery.slice(0, 200)}`,
    });

    return res.status(400).send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>400 — Security Threat Blocked</title>
        <style>
          body { background: #0d1117; color: #c9d1d9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
          .card { background: #161b22; border: 1px solid #d29922; border-radius: 14px; max-width: 520px; width: 100%; padding: 36px; box-shadow: 0 20px 50px rgba(210,153,34,0.15); text-align: center; }
          .icon { font-size: 3rem; color: #d29922; margin-bottom: 16px; }
          h1 { font-size: 1.4rem; color: #d29922; margin: 0 0 12px; font-weight: 700; }
          p { font-size: 0.92rem; color: #8b949e; line-height: 1.5; margin: 0 0 24px; }
          .btn { display: inline-block; padding: 10px 20px; background: #238636; border-radius: 8px; color: #fff; text-decoration: none; font-size: 0.85rem; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">⚠️</div>
          <h1>Security Threat Blocked</h1>
          <p>Potentially dangerous characters or payload patterns were detected in your request and blocked by our Web Application Firewall (WAF).</p>
          <a href="/" class="btn">Return to Homepage</a>
        </div>
      </body>
      </html>
    `);
  }

  next();
};
