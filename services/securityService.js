import prisma from '../lib/prisma.js';

// In-memory blocked IPs cache (refreshed every 30s or on update)
let blockedIpsCache = new Set();
let lastCacheUpdate = 0;
const CACHE_TTL_MS = 30000;

/**
 * Refresh blocked IPs cache from DB
 */
export const refreshBlockedIpsCache = async () => {
  try {
    const list = await prisma.blockedIp.findMany({ select: { ip: true } });
    blockedIpsCache = new Set(list.map((item) => item.ip.trim()));
    lastCacheUpdate = Date.now();
  } catch (err) {
    console.error('Error refreshing blocked IPs cache:', err.message);
  }
};

/**
 * Check if IP is blocked
 */
export const isIpBlocked = async (ip) => {
  if (!ip) return false;
  const cleanIp = String(ip).trim();
  if (Date.now() - lastCacheUpdate > CACHE_TTL_MS) {
    await refreshBlockedIpsCache();
  }
  return blockedIpsCache.has(cleanIp);
};

/**
 * Block an IP address
 */
export const blockIp = async (ip, reason = 'Security Policy Violation', blockedBy = 'Admin') => {
  if (!ip) return false;
  const cleanIp = String(ip).trim();
  try {
    await prisma.blockedIp.upsert({
      where: { ip: cleanIp },
      update: { reason, blockedBy },
      create: { ip: cleanIp, reason, blockedBy },
    });
    blockedIpsCache.add(cleanIp);

    await logSecurityEvent({
      eventType: 'Firewall Update',
      actionTaken: 'New Rule Implemented',
      sourceIp: cleanIp,
      targetUser: null,
      path: 'WAF Engine',
      severity: 'Low',
      details: `IP ${cleanIp} added to firewall blocklist (${reason}) by ${blockedBy}`,
    });
    return true;
  } catch (err) {
    console.error('Error blocking IP:', err.message);
    return false;
  }
};

/**
 * Unblock an IP address
 */
export const unblockIp = async (ip) => {
  if (!ip) return false;
  const cleanIp = String(ip).trim();
  try {
    await prisma.blockedIp.deleteMany({ where: { ip: cleanIp } });
    blockedIpsCache.delete(cleanIp);

    await logSecurityEvent({
      eventType: 'Firewall Update',
      actionTaken: 'Rule Removed',
      sourceIp: cleanIp,
      targetUser: null,
      path: 'WAF Engine',
      severity: 'Low',
      details: `IP ${cleanIp} unblocked and removed from firewall rule list`,
    });
    return true;
  } catch (err) {
    console.error('Error unblocking IP:', err.message);
    return false;
  }
};

/**
 * Log a security event into SecurityLog
 */
export const logSecurityEvent = async ({
  eventType = 'Security Event',
  actionTaken = 'Logged',
  sourceIp = '127.0.0.1',
  targetUser = null,
  path = '/',
  severity = 'Low',
  details = null,
}) => {
  try {
    const cleanIp = String(sourceIp || '127.0.0.1')
      .split(',')[0]
      .trim();

    return await prisma.securityLog.create({
      data: {
        eventType,
        actionTaken,
        sourceIp: cleanIp,
        targetUser: targetUser ? String(targetUser).slice(0, 100) : null,
        path: path ? String(path).slice(0, 255) : '/',
        severity, // "Critical" | "High" | "Medium" | "Low"
        details: details ? String(details).slice(0, 1000) : null,
      },
    });
  } catch (err) {
    console.error('Failed to log security event:', err.message);
    return null;
  }
};

/**
 * Seed initial sample security events if SecurityLog is empty
 * Matches the Metronic theme screenshot layout and events
 */
export const seedInitialSecurityLogsIfEmpty = async () => {
  try {
    const count = await prisma.securityLog.count();
    if (count > 0) return;

    const sampleLogs = [
      {
        eventType: 'Unauthorized Access',
        actionTaken: 'Login Attempt Blocked',
        sourceIp: '192.168.10.15',
        targetUser: 'admin',
        path: '/admin/users',
        severity: 'High',
        details: 'Invalid administrative token & unauthorized subnet access attempt',
        offsetMinutes: 2,
      },
      {
        eventType: 'Key Rotation',
        actionTaken: 'Key Successfully Rotated',
        sourceIp: '10.0.0.1',
        targetUser: 'System',
        path: '192.168.1.1',
        severity: 'Medium',
        details: 'Automated 30-day session encryption key rotation completed',
        offsetMinutes: 15,
      },
      {
        eventType: 'Suspicious Login',
        actionTaken: 'User Account Locked',
        sourceIp: '172.16.254.3',
        targetUser: 'sarah_dev',
        path: '10.2.2.2',
        severity: 'High',
        details: 'Geographic anomaly: Login attempt from unauthorized continent within 5 minutes',
        offsetMinutes: 48,
      },
      {
        eventType: 'Firewall Update',
        actionTaken: 'New Rule Implemented',
        sourceIp: '192.168.1.100',
        targetUser: 'WAF Engine',
        path: '172.16.0.1',
        severity: 'Low',
        details: 'Rate-limit threshold rule automatically enforced for rapid endpoint querying',
        offsetMinutes: 75,
      },
      {
        eventType: 'Traffic Anomaly',
        actionTaken: 'Traffic Analysis Initiated',
        sourceIp: '10.0.1.200',
        targetUser: 'Public API',
        path: '10.1.2.50',
        severity: 'Critical',
        details: 'Surge of 850 requests/min targeting /posts endpoint. Mitigation active.',
        offsetMinutes: 120,
      },
      {
        eventType: 'Transfer Completed',
        actionTaken: 'Login Attempt Blocked',
        sourceIp: '192.168.2.150',
        targetUser: 'guest_user',
        path: '192.168.2.1',
        severity: 'Medium',
        details: 'Stale OAuth callback session rejected during authentication transfer',
        offsetMinutes: 195,
      },
      {
        eventType: 'Data Backup Completed',
        actionTaken: 'Backup Verified',
        sourceIp: '10.1.1.20',
        targetUser: 'Backup Daemon',
        path: '192.168.4.1',
        severity: 'Low',
        details: 'PostgreSQL database full snapshot verified and encrypted with SHA-256',
        offsetMinutes: 280,
      },
      {
        eventType: 'Network Scanning',
        actionTaken: 'Scanning Completed',
        sourceIp: '172.16.0.5',
        targetUser: 'Security Scanner',
        path: '10.3.3.3',
        severity: 'Medium',
        details: 'Routine internal port scan and SSL certificate expiration audit passed',
        offsetMinutes: 340,
      },
      {
        eventType: 'Access Revoked',
        actionTaken: 'Login Attempt Blocked',
        sourceIp: '192.168.3.30',
        targetUser: 'linlin_tun',
        path: '172.16.1.1',
        severity: 'High',
        details: 'Banned user attempted to authenticate using cached browser cookie',
        offsetMinutes: 420,
      },
      {
        eventType: 'System Maintenance',
        actionTaken: 'Maintenance Completed',
        sourceIp: '10.2.2.40',
        targetUser: 'System Scheduler',
        path: '192.168.5.1',
        severity: 'Low',
        details: 'Purged 1,240 expired visitor session tokens from server memory',
        offsetMinutes: 510,
      },
    ];

    const now = Date.now();
    for (const log of sampleLogs) {
      const createdAt = new Date(now - log.offsetMinutes * 60 * 1000);
      await prisma.securityLog.create({
        data: {
          eventType: log.eventType,
          actionTaken: log.actionTaken,
          sourceIp: log.sourceIp,
          targetUser: log.targetUser,
          path: log.path,
          severity: log.severity,
          details: log.details,
          createdAt,
        },
      });
    }

    // Seed sample blocked IP
    await prisma.blockedIp.upsert({
      where: { ip: '192.168.1.100' },
      update: {},
      create: {
        ip: '192.168.1.100',
        reason: 'Automated Scraping Bot Violation',
        blockedBy: 'WAF Engine',
      },
    });

    console.log('Seeded initial security logs successfully.');
  } catch (err) {
    console.error('Error seeding initial security logs:', err.message);
  }
};
