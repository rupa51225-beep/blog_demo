import session from 'express-session';
import prisma from './prisma.js';

const ONE_DAY_MS = 1000 * 60 * 60 * 24;

/**
 * PostgreSQL-backed express-session Store using Prisma.
 * Persists user/admin sessions across browser restarts and Node.js server restarts.
 * Includes a parameterized $queryRaw/$executeRaw fallback if `prisma.session`
 * isn't loaded yet in an active nodemon process.
 */
export default class PrismaSessionStore extends session.Store {
  constructor({ cleanupIntervalMs = 15 * 60 * 1000 } = {}) {
    super();
    if (cleanupIntervalMs > 0) {
      const timer = setInterval(() => {
        this.pruneExpired().catch((err) =>
          console.error('[SessionStore] Prune error:', err.message)
        );
      }, cleanupIntervalMs);
      if (typeof timer.unref === 'function') timer.unref();
    }
  }

  getExpiresAt(sess) {
    if (sess?.cookie?.expires) {
      return new Date(sess.cookie.expires);
    }
    const maxAge = typeof sess?.cookie?.maxAge === 'number' ? sess.cookie.maxAge : ONE_DAY_MS;
    return new Date(Date.now() + maxAge);
  }

  async pruneExpired() {
    const now = new Date();
    if (prisma.session) {
      await prisma.session.deleteMany({
        where: { expiresAt: { lt: now } },
      });
      return;
    }
    await prisma.$executeRaw`DELETE FROM "Session" WHERE "expiresAt" < ${now}`;
  }

  async _findSession(sid) {
    if (prisma.session) {
      return prisma.session.findUnique({ where: { sid } });
    }
    const rows = await prisma.$queryRaw`
      SELECT "sid", "data", "expiresAt" FROM "Session" WHERE "sid" = ${sid} LIMIT 1
    `;
    return rows[0] || null;
  }

  async _upsertSession(sid, data, expiresAt) {
    if (prisma.session) {
      await prisma.session.upsert({
        where: { sid },
        update: { data, expiresAt },
        create: { sid, data, expiresAt },
      });
      return;
    }
    await prisma.$executeRaw`
      INSERT INTO "Session" ("sid", "data", "expiresAt")
      VALUES (${sid}, ${data}, ${expiresAt})
      ON CONFLICT ("sid") DO UPDATE SET "data" = EXCLUDED."data", "expiresAt" = EXCLUDED."expiresAt"
    `;
  }

  async _deleteSession(sid) {
    if (prisma.session) {
      await prisma.session.deleteMany({ where: { sid } });
      return;
    }
    await prisma.$executeRaw`DELETE FROM "Session" WHERE "sid" = ${sid}`;
  }

  async _touchSession(sid, expiresAt) {
    if (prisma.session) {
      await prisma.session.updateMany({
        where: { sid },
        data: { expiresAt },
      });
      return;
    }
    await prisma.$executeRaw`
      UPDATE "Session" SET "expiresAt" = ${expiresAt} WHERE "sid" = ${sid}
    `;
  }

  get(sid, callback) {
    this._findSession(sid)
      .then((row) => {
        if (!row) return callback(null, null);
        if (new Date(row.expiresAt) <= new Date()) {
          return this._deleteSession(sid).then(() => callback(null, null));
        }
        return callback(null, JSON.parse(row.data));
      })
      .catch((err) => callback(err));
  }

  set(sid, sess, callback) {
    const data = JSON.stringify(sess);
    const expiresAt = this.getExpiresAt(sess);
    this._upsertSession(sid, data, expiresAt)
      .then(() => callback && callback(null))
      .catch((err) => callback && callback(err));
  }

  destroy(sid, callback) {
    this._deleteSession(sid)
      .then(() => callback && callback(null))
      .catch((err) => callback && callback(err));
  }

  touch(sid, sess, callback) {
    const expiresAt = this.getExpiresAt(sess);
    this._touchSession(sid, expiresAt)
      .then(() => callback && callback(null))
      .catch((err) => callback && callback(err));
  }
}
