import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import prisma from '../lib/prisma.js';
import { logSecurityEvent } from './securityService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKUPS_DIR = path.join(__dirname, '../storage/backups');

export const BACKUP_TABLE_GROUPS = {
  users: {
    label: 'Users & Follows',
    models: ['user', 'follow'],
  },
  content: {
    label: 'Posts, Categories & Tags',
    models: ['post', 'category', 'tag'],
  },
  engagement: {
    label: 'Comments, Reactions & Bookmarks',
    models: ['comment', 'commentLike', 'reaction', 'bookmark'],
  },
  donations: {
    label: 'Coffee Tips & Donations',
    models: ['coffeeTip'],
  },
  notifications: {
    label: 'Notifications',
    models: ['notification'],
  },
  security: {
    label: 'Security, Blocked IPs & Visitor Logs',
    models: ['securityLog', 'blockedIp', 'visitorLog'],
  },
};

const ALL_GROUP_KEYS = Object.keys(BACKUP_TABLE_GROUPS);

const ensureBackupsDir = () => {
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
};

const pad2 = (n) => String(n).padStart(2, '0');

const formatTimestampForFile = (date = new Date()) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}_${pad2(date.getHours())}-${pad2(date.getMinutes())}-${pad2(date.getSeconds())}`;

const formatLocalDate = (date = new Date()) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const formatLocalHHMM = (date = new Date()) =>
  `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

const isValidHHMM = (val) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(val || '').trim());

export const resolveBackupFilePath = (filename) => {
  const safeName = path.basename(String(filename || ''));
  if (!/^backup-[a-zA-Z0-9_.-]+\.(json|sql)(\.gz)?$/.test(safeName)) {
    return null;
  }
  return path.join(BACKUPS_DIR, safeName);
};

const MODEL_TO_PG_TABLE = {
  user: 'User',
  follow: 'Follow',
  post: 'Post',
  category: 'Category',
  tag: 'Tag',
  comment: 'Comment',
  commentLike: 'CommentLike',
  reaction: 'Reaction',
  bookmark: 'Bookmark',
  coffeeTip: 'CoffeeTip',
  notification: 'Notification',
  securityLog: 'SecurityLog',
  blockedIp: 'BlockedIp',
  visitorLog: 'VisitorLog',
};

const quoteSqlIdent = (ident) => `"${String(ident).replace(/"/g, '""')}"`;

const formatSqlLiteral = (val) => {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'bigint') return val.toString();
  if (val instanceof Date) return `'${val.toISOString()}'`;
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
  return `'${str.replace(/'/g, "''")}'`;
};

const buildSqlDump = ({ models, data, now, type, label }) => {
  const lines = [
    '-- App3 PostgreSQL Data Backup',
    `-- Generated: ${now.toISOString()}`,
    `-- Type: ${type}${label ? ` (${label.replace(/[\r\n]+/g, ' ')})` : ''}`,
    `-- Tables: ${models.join(', ')}`,
    '',
    'BEGIN;',
    '',
  ];

  for (const model of models) {
    const tableName = MODEL_TO_PG_TABLE[model] || model;
    const rows = data[model] || [];
    lines.push(`-- Table: ${quoteSqlIdent(tableName)} (${rows.length} rows)`);
    if (rows.length === 0) {
      lines.push('');
      continue;
    }

    const columns = Object.keys(rows[0]);
    const colList = columns.map(quoteSqlIdent).join(', ');
    for (const row of rows) {
      const values = columns.map((col) => formatSqlLiteral(row[col])).join(', ');
      lines.push(`INSERT INTO ${quoteSqlIdent(tableName)} (${colList}) VALUES (${values}) ON CONFLICT DO NOTHING;`);
    }
    lines.push('');
  }

  lines.push('COMMIT;', '');
  return lines.join('\n');
};

export const getOrCreateBackupSchedule = async () => {
  return prisma.backupScheduleConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      enabled: true,
      firstRunTime: '02:00',
      secondRunTime: '14:00',
      retentionCount: 14,
    },
  });
};

export const updateBackupSchedule = async ({ enabled, firstRunTime, secondRunTime, retentionCount }) => {
  const current = await getOrCreateBackupSchedule();
  const nextFirst = isValidHHMM(firstRunTime) ? firstRunTime.trim() : current.firstRunTime;
  const nextSecond = isValidHHMM(secondRunTime) ? secondRunTime.trim() : current.secondRunTime;
  const parsedRetention = Math.min(Math.max(parseInt(retentionCount, 10) || current.retentionCount, 2), 100);

  return prisma.backupScheduleConfig.upsert({
    where: { id: 1 },
    update: {
      enabled: Boolean(enabled),
      firstRunTime: nextFirst,
      secondRunTime: nextSecond,
      retentionCount: parsedRetention,
    },
    create: {
      id: 1,
      enabled: Boolean(enabled),
      firstRunTime: nextFirst,
      secondRunTime: nextSecond,
      retentionCount: parsedRetention,
    },
  });
};

const resolveModelsFromGroups = (tableGroups) => {
  const keys = Array.isArray(tableGroups) && tableGroups.length > 0
    ? tableGroups.filter((k) => ALL_GROUP_KEYS.includes(k))
    : ALL_GROUP_KEYS;

  const selectedKeys = keys.length > 0 ? keys : ALL_GROUP_KEYS;
  const models = [];
  for (const key of selectedKeys) {
    for (const model of BACKUP_TABLE_GROUPS[key].models) {
      if (!models.includes(model)) models.push(model);
    }
  }
  return { selectedKeys, models };
};

export const createDatabaseBackup = async ({
  type = 'CUSTOM',
  label = null,
  tableGroups = ALL_GROUP_KEYS,
  compress = true,
  format = null,
  createdById = null,
} = {}) => {
  ensureBackupsDir();

  const normalizedType = type === 'AUTO' ? 'AUTO' : 'CUSTOM';
  const cleanLabel = label ? String(label).trim().slice(0, 80) : null;
  const { models } = resolveModelsFromGroups(tableGroups);
  const now = new Date();
  const suffix = crypto.randomBytes(3).toString('hex');

  const allowedFormats = ['json.gz', 'json', 'sql', 'sql.gz'];
  const resolvedFormat = allowedFormats.includes(format)
    ? format
    : (compress ? 'json.gz' : 'json');
  const isCompressed = resolvedFormat.endsWith('.gz');
  const isSql = resolvedFormat.startsWith('sql');

  const filename = `backup-${formatTimestampForFile(now)}-${normalizedType.toLowerCase()}-${suffix}.${resolvedFormat}`;
  const filePath = path.join(BACKUPS_DIR, filename);

  try {
    const data = {};
    const rowCounts = {};
    let totalRows = 0;

    for (const model of models) {
      const rows = await prisma[model].findMany();
      data[model] = rows;
      rowCounts[model] = rows.length;
      totalRows += rows.length;
    }

    let rawText;
    if (isSql) {
      rawText = buildSqlDump({ models, data, now, type: normalizedType, label: cleanLabel });
    } else {
      const payload = {
        meta: {
          app: 'app3',
          version: 1,
          type: normalizedType,
          label: cleanLabel,
          createdAt: now.toISOString(),
          tables: models,
          rowCounts,
          totalRows,
        },
        data,
      };
      rawText = JSON.stringify(payload, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
    }

    const fileBuffer = isCompressed ? zlib.gzipSync(Buffer.from(rawText, 'utf8')) : Buffer.from(rawText, 'utf8');
    fs.writeFileSync(filePath, fileBuffer);

    const record = await prisma.databaseBackup.create({
      data: {
        filename,
        type: normalizedType,
        label: cleanLabel,
        tables: JSON.stringify(models),
        rowCount: totalRows,
        sizeBytes: fileBuffer.length,
        compressed: isCompressed,
        status: 'SUCCESS',
        createdById,
      },
    });

    await logSecurityEvent({
      eventType: 'Database Backup',
      actionTaken: `${normalizedType} Backup Created`,
      sourceIp: '127.0.0.1',
      targetUser: createdById ? `Admin #${createdById}` : 'Scheduler',
      path: '/admin/backups',
      severity: 'Low',
      details: `Created ${filename} (${totalRows} rows, ${models.length} tables)`,
    });

    return record;
  } catch (err) {
    console.error('[BackupService] Backup failed:', err);
    return prisma.databaseBackup.create({
      data: {
        filename,
        type: normalizedType,
        label: cleanLabel,
        tables: JSON.stringify(models),
        rowCount: 0,
        sizeBytes: 0,
        compressed: Boolean(compress),
        status: 'FAILED',
        errorMessage: String(err.message || err).slice(0, 500),
        createdById,
      },
    });
  }
};

export const pruneOldAutoBackups = async (retentionCount = 14) => {
  const keep = Math.max(parseInt(retentionCount, 10) || 14, 2);
  const autoBackups = await prisma.databaseBackup.findMany({
    where: { type: 'AUTO' },
    orderBy: { createdAt: 'desc' },
    skip: keep,
  });

  for (const b of autoBackups) {
    const filePath = resolveBackupFilePath(b.filename);
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        console.error(`[BackupService] Failed to delete old backup file ${b.filename}:`, e.message);
      }
    }
    await prisma.databaseBackup.delete({ where: { id: b.id } });
  }
};

export const deleteDatabaseBackup = async (id) => {
  const backupId = parseInt(id, 10);
  if (isNaN(backupId)) return false;

  const existing = await prisma.databaseBackup.findUnique({ where: { id: backupId } });
  if (!existing) return false;

  const filePath = resolveBackupFilePath(existing.filename);
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  await prisma.databaseBackup.delete({ where: { id: backupId } });
  return true;
};

let autoBackupRunning = false;

/**
 * Checks whether either of the 2 daily scheduled backup slots is due and has not yet run today.
 */
export const runScheduledAutoBackupIfDue = async (now = new Date()) => {
  if (autoBackupRunning) return null;
  autoBackupRunning = true;

  try {
    const config = await getOrCreateBackupSchedule();
    if (!config.enabled) return null;

    const today = formatLocalDate(now);
    const currentHHMM = formatLocalHHMM(now);
    const slots = [config.firstRunTime, config.secondRunTime].filter(isValidHHMM).sort();

    // Find the latest slot for today whose scheduled HH:MM has arrived
    const dueSlots = slots.filter((s) => currentHHMM >= s);
    if (dueSlots.length === 0) return null;

    const targetSlot = dueSlots[dueSlots.length - 1];
    const slotKey = `${today}_${targetSlot}`;

    if (config.lastSlotKey === slotKey) {
      return null; // Already ran for this slot today
    }

    // Claim slot before executing backup to prevent duplicate triggers
    await prisma.backupScheduleConfig.update({
      where: { id: 1 },
      data: {
        lastSlotKey: slotKey,
        lastAutoRunAt: now,
      },
    });

    const record = await createDatabaseBackup({
      type: 'AUTO',
      label: `Scheduled (${targetSlot})`,
      tableGroups: ALL_GROUP_KEYS,
      compress: true,
      createdById: null,
    });

    await pruneOldAutoBackups(config.retentionCount);
    console.log(`[BackupScheduler] Auto backup completed for slot ${slotKey}: ${record.filename}`);
    return record;
  } catch (err) {
    console.error('[BackupScheduler] Error running scheduled backup:', err.message);
    return null;
  } finally {
    autoBackupRunning = false;
  }
};
