-- ============================================================
-- 🚀 SCALABILITY: Database Indexes for manga_library
-- Run this ONCE after setting up the database.
-- These indexes make search, sort, and filtering 10-100x faster.
-- ============================================================

USE manga_library;

-- ------- manga table -------

-- Full-text index for title search (replaces slow LIKE '%query%')
ALTER TABLE manga ADD FULLTEXT INDEX IF NOT EXISTS idx_manga_title_ft (title);

-- Index for "Most Popular" sort (ORDER BY views DESC)
ALTER TABLE manga ADD INDEX IF NOT EXISTS idx_manga_views (views DESC);

-- Index for "Top Rated" sort (ORDER BY rating DESC)
ALTER TABLE manga ADD INDEX IF NOT EXISTS idx_manga_rating (rating DESC);

-- Index for "Latest Updates" sort (ORDER BY last_synced_at DESC)
ALTER TABLE manga ADD INDEX IF NOT EXISTS idx_manga_synced (last_synced_at DESC);

-- Index for status filter (WHERE status = 'ongoing')
ALTER TABLE manga ADD INDEX IF NOT EXISTS idx_manga_status (status);

-- ------- chapters table -------

-- Index for fetching all chapters of a manga (most common query)
ALTER TABLE chapters ADD INDEX IF NOT EXISTS idx_chapters_manga (manga_id, chapter_number DESC);

-- ------- comments table -------

-- Index for fetching comments for a manga/chapter
ALTER TABLE comments ADD INDEX IF NOT EXISTS idx_comments_manga_chapter (manga_id, chapter_number);

-- Index for fetching replies (WHERE parent_id = ?)
ALTER TABLE comments ADD INDEX IF NOT EXISTS idx_comments_parent (parent_id);

-- ------- comment_votes table -------
ALTER TABLE comment_votes ADD INDEX IF NOT EXISTS idx_votes_comment (comment_id);

-- ------- manga_ratings table -------
ALTER TABLE manga_ratings ADD INDEX IF NOT EXISTS idx_ratings_manga (manga_id);

-- ------- user_history table -------
ALTER TABLE user_history ADD INDEX IF NOT EXISTS idx_history_user (user_id, updated_at DESC);

-- ------- user_library table -------
ALTER TABLE user_library ADD INDEX IF NOT EXISTS idx_library_user (user_id);

-- ------- latest_updates table -------
ALTER TABLE latest_updates ADD INDEX IF NOT EXISTS idx_latest_updated (updated_at DESC);

-- Verify
SHOW INDEX FROM manga;
SHOW INDEX FROM chapters;
