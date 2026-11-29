import prisma from './prisma.js';
import { createNotification, notifyFollowersOfPost } from '../services/notificationService.js';
import { runScheduledAutoBackupIfDue } from '../services/backupService.js';

export const runAutoBackupCheck = async () => {
  await runScheduledAutoBackupIfDue();
};

// Sends 5-minute reminder notifications and auto-publishes SCHEDULED posts whose scheduledAt time has arrived
export const publishScheduledPosts = async () => {
  try {
    const now = new Date();
    const fiveMinutesFromNow = new Date(now.getTime() + 5 * 60 * 1000);

    // 1. Send 5-minute pre-publish reminder to authors
    const upcomingPosts = await prisma.post.findMany({
      where: {
        status: 'SCHEDULED',
        scheduledAt: {
          gt: now,
          lte: fiveMinutesFromNow,
        },
      },
      select: {
        id: true,
        title: true,
        authorId: true,
        scheduledAt: true,
      },
    });

    for (const post of upcomingPosts) {
      const existingReminder = await prisma.notification.findFirst({
        where: {
          userId: post.authorId,
          postId: post.id,
          type: 'SCHEDULE_REMINDER',
        },
        select: { id: true },
      });

      if (!existingReminder) {
        const cleanTitle = (post.title || 'Untitled post').slice(0, 80);
        await createNotification({
          userId: post.authorId,
          type: 'SCHEDULE_REMINDER',
          title: 'Post publishing in 5 minutes',
          message: `Reminder: Your scheduled post "${cleanTitle}" will be published in 5 minutes.`,
          link: `/posts/${post.id}`,
          postId: post.id,
          allowSelf: true,
        });
      }
    }

    // 2. Auto-publish posts whose scheduled time has arrived
    const duePosts = await prisma.post.findMany({
      where: {
        status: 'SCHEDULED',
        scheduledAt: { lte: now },
      },
      include: {
        author: { select: { username: true } },
      },
    });

    if (duePosts.length > 0) {
      for (const post of duePosts) {
        await prisma.post.update({
          where: { id: post.id },
          data: {
            status: 'PUBLISHED',
            // Update createdAt to the scheduled time so the post publishes with its intended timestamp
            createdAt: post.scheduledAt || now,
          },
        });

        if (!post.isFlagged) {
          await notifyFollowersOfPost({
            authorId: post.authorId,
            authorName: post.author?.username || 'An author',
            postId: post.id,
            postTitle: post.title,
          });
        }
      }
      console.log(`[Scheduler] Auto-published ${duePosts.length} scheduled post(s) at ${now.toLocaleString()}`);
    }
  } catch (err) {
    console.error('[Scheduler] Error publishing scheduled posts:', err.message);
  }
};
