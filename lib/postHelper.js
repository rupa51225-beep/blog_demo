/**
 * Post helper utilities for enriching posts with computed reactions,
 * coffee tips, comments count, bookmarks, and reading times.
 */

export const enrichPost = (post, currentUserId = null, bookmarkedPostIds = null) => {
  if (!post) return post;

  // 1. Coffees / Tips (approved only)
  const coffeeTips = (post.coffeeTips || []).filter((t) => !t.status || t.status === 'APPROVED');
  const totalCoffees = coffeeTips.length;
  const hasGivenCoffee = currentUserId
    ? coffeeTips.some((t) => t.senderId === currentUserId)
    : false;

  // 2. Reactions
  const reactions = post.reactions || [];
  let clapCount = 0;
  let repostCount = 0;
  let isClapped = false;
  let isReposted = false;

  reactions.forEach((r) => {
    if (r.type === 'LIKE') {
      clapCount += (r.count || 1);
      if (currentUserId && r.authorId === currentUserId) {
        isClapped = true;
      }
    } else if (r.type === 'REPOST') {
      repostCount += 1;
      if (currentUserId && r.authorId === currentUserId) {
        isReposted = true;
      }
    }
  });

  // Fallback if clapCount is 0 but _count.reactions was passed without reactions array
  if (clapCount === 0 && post._count && typeof post._count.reactions !== 'undefined' && reactions.length === 0) {
    clapCount = post._count.reactions;
  }

  // 3. Comments count
  const commentCount = (post._count && typeof post._count.comments !== 'undefined')
    ? post._count.comments
    : ((post.comments && Array.isArray(post.comments)) ? post.comments.length : 0);

  // 4. Bookmark status
  const isBookmarked = bookmarkedPostIds
    ? bookmarkedPostIds.has(post.id)
    : (typeof post.isBookmarked !== 'undefined' ? post.isBookmarked : false);

  // 5. Reading time
  const readingTime = post.content
    ? Math.max(1, Math.ceil(post.content.trim().split(/\s+/).length / 200))
    : 1;

  return {
    ...post,
    totalCoffees,
    hasGivenCoffee,
    clapCount,
    repostCount,
    commentCount,
    isClapped,
    isReposted,
    isBookmarked,
    readingTime,
  };
};
