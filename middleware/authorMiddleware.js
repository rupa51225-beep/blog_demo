import prisma from "../lib/prisma.js";

/**
 * Middleware ensuring only Authors and Admins can publish or access story creation tools
 */
export const isAuthorOrAdmin = async (req, res, next) => {
  if (!req.session.userId) {
    return res.redirect('/auth/login');
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: {
        id: true,
        username: true,
        role: true,
        isBanned: true,
        authorRequestStatus: true,
        authorRequestedAt: true,
      }
    });

    if (!user) {
      req.session.destroy();
      return res.redirect('/auth/login');
    }

    if (user.isBanned) {
      return res.status(403).render('auth/login', {
        message: 'Your account is suspended. Publishing stories is disabled.'
      });
    }

    if (user.role !== 'AUTHOR' && user.role !== 'ADMIN') {
      return res.status(403).render('posts/not-author', {
        title: 'Author Access Required',
        user,
        requestSent: req.query && req.query.requested === '1',
      });
    }

    req.session.role = user.role;
    res.locals.role = user.role;
    next();
  } catch (err) {
    console.error('Error in isAuthorOrAdmin middleware:', err);
    return res.status(500).send('Authorization check error');
  }
};

export default isAuthorOrAdmin;
