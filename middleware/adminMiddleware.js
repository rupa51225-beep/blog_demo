import prisma from "../lib/prisma.js";
import { logSecurityEvent } from "../services/securityService.js";
import { getClientIp } from "./securityMiddleware.js";

/**
 * Middleware strictly protecting Admin routes
 * Only users with role === 'ADMIN' are allowed.
 */
const isAdmin = async (req, res, next) => {
  const clientIp = getClientIp(req);

  if (!req.session.userId) {
    await logSecurityEvent({
      eventType: 'Unauthorized Access',
      actionTaken: 'Login Redirect (401)',
      sourceIp: clientIp,
      targetUser: 'Unauthenticated',
      path: req.originalUrl,
      severity: 'Medium',
      details: `Unauthenticated user tried to visit protected admin route: ${req.originalUrl}`,
    });
    return res.redirect('/admin/login');
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { id: true, username: true, role: true, isBanned: true }
    });

    if (!user) {
      req.session.destroy();
      return res.redirect('/admin/login');
    }

    if (user.isBanned) {
      await logSecurityEvent({
        eventType: 'Unauthorized Access',
        actionTaken: 'Banned Admin Access Blocked',
        sourceIp: clientIp,
        targetUser: user.username,
        path: req.originalUrl,
        severity: 'High',
        details: `Suspended user ${user.username} attempted to reach ${req.originalUrl}`,
      });
      return res.status(403).render('admin/login', {
        message: 'Your account has been suspended and cannot access administrative tools.',
        email: ''
      });
    }

    if (user.role !== 'ADMIN') {
      await logSecurityEvent({
        eventType: 'Unauthorized Access',
        actionTaken: 'Admin Access Denied (403)',
        sourceIp: clientIp,
        targetUser: user.username,
        path: req.originalUrl,
        severity: 'High',
        details: `User ${user.username} (${user.role}) attempted unauthorized access to admin section: ${req.originalUrl}`,
      });
      return res.status(403).render('admin/login', {
        message: 'Access Denied: You do not have administrator permissions to access the Admin Dashboard.',
        email: ''
      });
    }

    // Keep session role synchronized
    req.session.role = user.role;
    res.locals.role = user.role;
    next();
  } catch (err) {
    console.error('Error in isAdmin middleware:', err);
    return res.status(500).send('Authorization error');
  }
};

export default isAdmin;
