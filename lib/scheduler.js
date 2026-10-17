import prisma from './prisma.js';

// Auto-publishes SCHEDULED posts whose scheduledAt time has arrived
export const publishScheduledPosts = async () => {
  try {
    const now = new Date();
    const duePosts = await prisma.post.findMany({
      where: {
        status: 'SCHEDULED',
        scheduledAt: { lte: now },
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
      }
      console.log(`[Scheduler] Auto-published ${duePosts.length} scheduled post(s) at ${now.toLocaleString()}`);
    }
  } catch (err) {
    console.error('[Scheduler] Error publishing scheduled posts:', err.message);
  }
};
