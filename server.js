import express from 'express';
import mysql from 'mysql2/promise';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { body, param, validationResult } from 'express-validator';
import dotenv from 'dotenv';
import logger from './src/logger.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- CONFIGURATION ---
const PORT = process.env.PORT || 3000;
const SUWAYOMI_DIR = process.env.SUWAYOMI_DIR || 'C:/Shubh/manga/library/mangas';
const JWT_SECRET = process.env.JWT_SECRET;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
const NODE_ENV = process.env.NODE_ENV || 'development';

// Validate required environment variables
if (!JWT_SECRET) {
    logger.error('FATAL: JWT_SECRET environment variable is required! Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
    process.exit(1);
}
// Enforce minimum entropy for JWT secret (256-bit)
if (JWT_SECRET.length < 32) {
    logger.error('FATAL: JWT_SECRET must be at least 32 characters (256 bits).');
    process.exit(1);
}

const DB_CONFIG = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'manga_library',
    socketPath: process.env.MYSQL_UNIX_PORT,
    // --- SCALABILITY: Connection Pool Settings ---
    connectionLimit: parseInt(process.env.DB_POOL_LIMIT || '100', 10),      // Max concurrent DB connections
    waitForConnections: true,  // Queue requests when pool is full
    queueLimit: parseInt(process.env.DB_QUEUE_LIMIT || '200', 10)           // Max queued requests before error
};

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Cloudflare / reverse proxy)

// --- SECURITY MIDDLEWARE ---
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: [
                "'self'",
                "'unsafe-inline'",  // Required for Vite production module scripts
                "'unsafe-eval'",    // Required for some ad network scripts
                "https:",           // Allow ad network scripts from other domains
                "http:",
            ],
            styleSrc: [
                "'self'",
                "'unsafe-inline'",  // Required for inline styles (React, Tailwind)
                "https://fonts.googleapis.com",
            ],
            fontSrc: [
                "'self'",
                "https://fonts.gstatic.com",
            ],
            imgSrc: [
                "'self'",
                "data:",
                "blob:",
                "https://placehold.co",
                "https://*.effectivegatecpm.com",
                "https://*.adsterra.com",
                "https:",  // Allow ad images from any HTTPS source
            ],
            connectSrc: [
                "'self'",
                "https:",           // Allow ad networks to connect anywhere
                "http:",
            ],
            frameSrc: [
                "'self'",
                "https:",           // Allow ad network iframes
                "http:",
            ],
            mediaSrc: ["'self'"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            scriptSrcAttr: ["'unsafe-inline'"],
        },
    },
}));
app.use(compression());
const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        // Production: strict allowlist
        if (NODE_ENV === 'production') {
            if (origin === ALLOWED_ORIGIN) return callback(null, true);
            console.log("Blocked by CORS (prod):", origin);
            return callback(new Error('Not allowed by CORS'));
        } else {
            // Development: allow localhost and common LAN ranges
            const allowedOrigins = [ALLOWED_ORIGIN, 'http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:3000'];
            const isLocalNetwork = /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/.test(origin) ||
                /^http:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/.test(origin);

            if (allowedOrigins.indexOf(origin) !== -1 || isLocalNetwork) {
                callback(null, true);
            } else {
                console.log("Blocked by CORS (dev):", origin);
                callback(new Error('Not allowed by CORS'));
            }
        }
    },
    credentials: true
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' })); // Limit request size

// --- SCALABILITY: Rate Limiters ---
const authLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 10, // Strict: 10 login attempts per minute per IP
    message: 'Too many authentication attempts, please try again later',
    standardHeaders: true,
    legacyHeaders: false,
});

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200, // 200 write actions per 15 min (comments, reactions, ratings)
    message: 'Too many requests, please try again later',
    standardHeaders: true,
    legacyHeaders: false,
});

// Separate limiter for expensive search/read endpoints
const searchLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 60,                 // 60 searches per minute per IP (1/sec)
    message: 'Too many search requests, please slow down',
    standardHeaders: true,
    legacyHeaders: false,
});

// --- SCALABILITY: Simple In-Memory Cache ---
// Stores { data, expiresAt } per key. Avoids a Redis dependency for read-heavy endpoints.
const _cache = new Map();
const cache = {
    get(key) {
        const entry = _cache.get(key);
        if (!entry) return null;
        if (Date.now() > entry.expiresAt) { _cache.delete(key); return null; }
        return entry.data;
    },
    set(key, data, ttlSeconds = 60) {
        _cache.set(key, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
    },
    del(key) { _cache.delete(key); }
};

// Database Pool
let pool;
async function initDb() {
    try {
        pool = mysql.createPool(DB_CONFIG);
        logger.info('Database connected successfully');

        // Ensure manga_reactions table exists
        await pool.query(`
            CREATE TABLE IF NOT EXISTS manga_reactions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                manga_id INT NOT NULL,
                chapter_number DECIMAL(10,2) NULL,
                user_id INT NOT NULL,
                reaction_type VARCHAR(50) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY unique_user_reaction (manga_id, chapter_number, user_id, reaction_type)
            )
        `);

        // Token blacklist table for server-side JWT logout
        await pool.query(`
            CREATE TABLE IF NOT EXISTS token_blacklist (
                id INT AUTO_INCREMENT PRIMARY KEY,
                token_hash VARCHAR(64) NOT NULL UNIQUE,
                expires_at DATETIME NOT NULL,
                INDEX idx_expires (expires_at)
            )
        `);

        logger.info('Database tables verified');
    } catch (err) { logger.error('Database initialization failed:', err); }
}
initDb();

// Cleanup expired blacklist tokens every 6 hours
setInterval(async () => {
    try {
        const [result] = await pool.query('DELETE FROM token_blacklist WHERE expires_at < NOW()');
        if (result.affectedRows > 0) logger.info(`Cleaned up ${result.affectedRows} expired blacklisted tokens`);
    } catch (err) { logger.error('Token blacklist cleanup failed:', err); }
}, 6 * 60 * 60 * 1000);

// Helper: hash a JWT for blacklist storage (don't store raw tokens)
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// --- MIDDLEWARE: Authenticate User ---
const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // "Bearer TOKEN"
    if (!token) return res.sendStatus(401);

    try {
        const user = jwt.verify(token, JWT_SECRET);

        // Check if token has been blacklisted (logged out)
        const tokenHash = hashToken(token);
        const [rows] = await pool.query(
            'SELECT id FROM token_blacklist WHERE token_hash = ? AND expires_at > NOW()',
            [tokenHash]
        );
        if (rows.length > 0) return res.status(401).json({ error: 'Token has been invalidated. Please log in again.' });

        req.user = user;
        req.token = token; // Store token for logout use
        next();
    } catch (err) {
        return res.sendStatus(403);
    }
};

// --- 🖼️ IMAGE SERVER (DIRECT SUWAYOMI ACCESS) ---
app.use('/imageserver', express.static(SUWAYOMI_DIR, {
    dotfiles: 'deny',
    index: false,
    maxAge: '1y',  // Cache images for 1 year — they never change once written
    immutable: true, // Tells CDN/browser: don't revalidate, treat as permanent
    acceptRanges: false, // CRITICAL: Prevent 206 Partial Content so Cloudflare caches large files
    setHeaders: (res, path) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
}));

// CRITICAL: Catch missing imageserver files BEFORE they fall through to the SPA.
// Without this, a missing 001.jpeg probe returns index.html (200 OK) which
// Cloudflare then caches for 1 year under that URL, breaking the image route.
app.use('/imageserver', (req, res) => {
    res.status(404).set('Cache-Control', 'no-store').end();
});

// --- 📚 PUBLIC API ENDPOINTS ---

// --- 📚 PUBLIC API ENDPOINTS ---

app.get('/api/health', (req, res) => { logger.info('Health check'); res.send('✅ Manga Server Running'); });

app.get('/api/popular', async (req, res) => {
    const cached = cache.get('popular');
    if (cached) return res.json(cached);
    try {
        const [rows] = await pool.query('SELECT id, title, cover_url, rating, views, description, genres, author, status FROM manga ORDER BY views DESC LIMIT 12');
        cache.set('popular', rows, 60); // Cache 60s
        res.json(rows);
    } catch (e) { console.error(e); res.status(500).json([]); }
});

app.get('/api/latest', async (req, res) => {
    const cached = cache.get('latest');
    if (cached) return res.json(cached);
    try {
        const [rows] = await pool.query(`
            SELECT m.id, m.title, m.cover_url, m.rating, m.views, lu.updated_at as last_synced_at, m.status 
            FROM latest_updates lu
            JOIN manga m ON lu.manga_id = m.id
            ORDER BY lu.updated_at DESC, m.id DESC
            LIMIT 42
        `);
        cache.set('latest', rows, 60); // Cache 60s
        res.json(rows);
    } catch (e) { console.error(e); res.status(500).json([]); }
});

app.get('/api/search', searchLimiter, async (req, res) => {
    const q = req.query.q || '';
    const genre = req.query.genre || ''; // Comma-separated genres
    const status = req.query.status || ''; // 'ongoing' or 'completed'
    const sort = req.query.sort || 'views'; // 'views', 'updated', 'az', 'rating'
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 24;

    const cacheKey = `search:${q}:${genre}:${status}:${sort}:${page}:${limit}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    try {
        let sql = 'SELECT id, title, cover_url, rating, views, last_synced_at FROM manga WHERE 1=1';
        const params = [];

        // Text search filter - Optimized with FULLTEXT if available, fallback to LIKE
        // Ideally, you should run the database_indexes.sql to add FULLTEXT index.
        if (q) {
            // Standardize on LIKE search for consistent substring matching
            // This fixes issues where "naruto" wouldn't match "naru" or similar substring cases
            sql += ' AND title LIKE ?';
            params.push(`%${q}%`);
        }

        // Genre filter (comma-separated, e.g., "Action,Romance")
        if (genre) {
            const genres = genre.split(',').map(g => g.trim());
            const genreConditions = genres.map(() => 'genres LIKE ?').join(' AND ');
            sql += ` AND (${genreConditions})`;
            genres.forEach(g => params.push(`%${g}%`));
        }

        // Status filter
        if (status && (status === 'ongoing' || status === 'completed')) {
            sql += ' AND status = ?';
            params.push(status);
        }


        // Sorting
        switch (sort) {
            case 'updated':
                sql += ' ORDER BY last_synced_at DESC';
                break;
            case 'az':
                sql += ' ORDER BY title ASC';
                break;
            case 'rating':
                sql += ' ORDER BY rating DESC';
                break;
            case 'views':
            default:
                sql += ' ORDER BY views DESC';
                break;
        }

        sql += ' LIMIT ?, ?';
        params.push((page - 1) * limit, limit);

        const [rows] = await pool.query(sql, params);
        cache.set(cacheKey, rows, 30); // Cache search queries for 30 seconds
        res.json(rows);
    } catch (e) {
        console.error('Search error:', e);
        res.status(500).json([]);
    }
});

app.get('/api/genres', async (req, res) => {
    const cached = cache.get('genres');
    if (cached) return res.json(cached);
    try {
        const [rows] = await pool.query('SELECT name FROM genres ORDER BY name ASC');
        const names = rows.map(r => r.name);
        cache.set('genres', names, 600); // Cache 10 minutes — genres rarely change
        res.json(names);
    } catch (e) {
        console.error('Genre fetch error:', e);
        res.status(500).json([]);
    }
});

app.get('/api/manga/:id', async (req, res) => {
    try {
        // Cache manga + chapters (not user-specific data) for 30s to absorb burst reads
        const cacheKey = `manga:${req.params.id}`;
        let mangaData = cache.get(cacheKey);

        if (!mangaData) {
            const [manga] = await pool.query('SELECT * FROM manga WHERE id = ?', [req.params.id]);
            if (manga.length === 0) return res.status(404).json({ error: 'Not found' });

            const [chapters] = await pool.query(
                'SELECT * FROM chapters WHERE manga_id = ? ORDER BY chapter_number DESC',
                [req.params.id]
            );
            mangaData = { manga: manga[0], chapters };
            cache.set(cacheKey, mangaData, 30); // Cache for 30 seconds
        }

        // User-specific rating is always fetched fresh (not cached)
        let userRating = 0;
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];

        if (token && JWT_SECRET) {
            try {
                const decoded = jwt.verify(token, JWT_SECRET);
                const [ratingRows] = await pool.query(
                    'SELECT rating FROM manga_ratings WHERE user_id = ? AND manga_id = ?',
                    [decoded.id, req.params.id]
                );
                if (ratingRows.length > 0) userRating = ratingRows[0].rating;
            } catch (err) {
                // Ignore invalid tokens for public endpoint
            }
        }

        res.json({ ...mangaData.manga, chapters: mangaData.chapters, user_rating: userRating });
    } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch manga details' }); }
});

// Batch fetch multiple manga (for Library page performance)
app.post('/api/manga/batch', async (req, res) => {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.json([]);
    }

    try {
        const placeholders = ids.map(() => '?').join(',');
        const [rows] = await pool.query(
            `SELECT id, title, cover_url, rating, views, status, last_synced_at FROM manga WHERE id IN (${placeholders})`,
            ids
        );
        res.json(rows);
    } catch (e) {
        console.error('Batch fetch error:', e);
        res.status(500).json([]);
    }
});

// --- 🔐 AUTHENTICATION ENDPOINTS ---

// Register
app.post('/api/auth/register',
    authLimiter,
    body('username').isLength({ min: 3, max: 30 }).trim().escape(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { username, password } = req.body;

        try {
            const hashedPassword = await bcrypt.hash(password, 10);
            await pool.query('INSERT INTO users (username, password_hash) VALUES (?, ?)', [username, hashedPassword]);
            res.status(201).json({ message: 'User created successfully' });
        } catch (e) {
            console.error('Registration error:', e);
            if (e.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({ error: 'Username already exists' });
            }
            res.status(500).json({ error: 'Registration failed' });
        }
    }
);

// Logout — blacklists the current token server-side
app.post('/api/auth/logout', authenticateToken, async (req, res) => {
    try {
        const tokenHash = hashToken(req.token);
        const expiresAt = new Date(req.user.exp * 1000); // JWT exp is in seconds
        await pool.query(
            'INSERT IGNORE INTO token_blacklist (token_hash, expires_at) VALUES (?, ?)',
            [tokenHash, expiresAt]
        );
        logger.info(`User ${req.user.username} logged out, token blacklisted`);
        res.json({ message: 'Logged out successfully' });
    } catch (e) {
        logger.error('Logout error:', e);
        res.status(500).json({ error: 'Logout failed' });
    }
});

// Login
app.post('/api/auth/login',
    authLimiter,
    body('username').trim().escape(),
    body('password').notEmpty(),
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        const { username, password } = req.body;
        try {
            const [users] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
            if (users.length === 0 || !(await bcrypt.compare(password, users[0].password_hash))) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            const user = users[0];
            const token = jwt.sign(
                { id: user.id, username: user.username },
                JWT_SECRET,
                { expiresIn: '7d' }
            );
            res.json({ token, username: user.username });
        } catch (e) {
            console.error('Login error:', e);
            res.status(500).json({ error: 'Login failed' });
        }
    }
);

// --- 💾 USER LIBRARY & HISTORY (SYNC) ---

// Get User Library
app.get('/api/user/library', authenticateToken, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT m.* FROM user_library ul 
             JOIN manga m ON ul.manga_id = m.id 
             WHERE ul.user_id = ?`,
            [req.user.id]
        );
        res.json(rows);
    } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch library' }); }
});

// Toggle Bookmark
app.post('/api/user/library/toggle', authenticateToken, async (req, res) => {
    const { mangaId } = req.body;
    try {
        const [exists] = await pool.query('SELECT * FROM user_library WHERE user_id = ? AND manga_id = ?', [req.user.id, mangaId]);
        if (exists.length > 0) {
            await pool.query('DELETE FROM user_library WHERE user_id = ? AND manga_id = ?', [req.user.id, mangaId]);
            res.json({ bookmarked: false });
        } else {
            await pool.query('INSERT INTO user_library (user_id, manga_id) VALUES (?, ?)', [req.user.id, mangaId]);
            res.json({ bookmarked: true });
        }
    } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to update library' }); }
});

// Get User History
app.get('/api/user/history', authenticateToken, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT m.*, uh.chapter_number as last_read_chapter, uh.updated_at 
             FROM user_history uh 
             JOIN manga m ON uh.manga_id = m.id 
             WHERE uh.user_id = ? 
             ORDER BY uh.updated_at DESC LIMIT 20`,
            [req.user.id]
        );
        res.json(rows);
    } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to fetch history' }); }
});

// Update History
app.post('/api/user/history', authenticateToken, async (req, res) => {
    const { mangaId, chapter } = req.body;
    try {
        await pool.query(
            `INSERT INTO user_history (user_id, manga_id, chapter_number) VALUES (?, ?, ?) 
             ON DUPLICATE KEY UPDATE chapter_number = VALUES(chapter_number), updated_at = NOW()`,
            [req.user.id, mangaId, chapter]
        );
        res.sendStatus(200);
    } catch (e) { console.error(e); res.status(500).json({ error: 'Failed to update history' }); }
});

// --- 💬 COMMENTS ---

// --- 💬 COMMENTS (Enhanced) ---

// Get Comments with Metadata (Votes, Replies)
app.get('/api/comments/:mangaId', async (req, res) => {
    const { mangaId } = req.params;
    const chapter = req.query.chapter || null;
    // Resolve userId from JWT token (prevents spoofing via query param)
    let userId = 0;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token && JWT_SECRET) {
        try { const decoded = jwt.verify(token, JWT_SECRET); userId = decoded.id; } catch (_) { }
    }

    // Query to fetch comments + vote counts + user's own vote
    // We fetch ALL comments for the manga/chapter and reconstruct tree in frontend or here.
    // Fetching flat list is easier for SQL.
    let sql = `
        SELECT 
            c.id, c.user_id, c.parent_id, c.content, c.chapter_number, c.created_at, c.is_spoiler,
            u.username,
            CAST(COALESCE(SUM(cv.value), 0) AS SIGNED) as score,
            CAST((SELECT value FROM comment_votes WHERE comment_id = c.id AND user_id = ?) AS SIGNED) as user_vote
        FROM comments c
        JOIN users u ON c.user_id = u.id
        LEFT JOIN comment_votes cv ON c.id = cv.comment_id
        WHERE c.manga_id = ?
    `;

    const params = [parseInt(userId), parseInt(mangaId)];

    if (chapter !== null && chapter !== undefined && chapter !== '') {
        const chapterNum = parseFloat(chapter);
        sql += ` AND ABS(c.chapter_number - ?) < 0.01`; // Increased epsilon slightly
        params.push(chapterNum);
    } else {
        sql += ` AND c.chapter_number IS NULL`;
    }

    sql += ` GROUP BY c.id ORDER BY c.created_at DESC`;

    try {
        const [rows] = await pool.query(sql, params);
        res.json(rows);
    } catch (e) {
        console.error("Get comments error:", e);
        res.status(500).json({ error: 'Failed to fetch comments' });
    }
});

// Post Comment
app.post('/api/comments',
    authenticateToken,
    apiLimiter,
    body('mangaId').isInt(),
    body('content').isLength({ min: 1, max: 2000 }).trim(), // Increased limit
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const { mangaId, chapter, content, parentId, isSpoiler } = req.body;

        try {
            // Verify parent exists if reply
            if (parentId) {
                const [parent] = await pool.query('SELECT id FROM comments WHERE id = ?', [parentId]);
                if (parent.length === 0) return res.status(404).json({ error: 'Parent comment not found' });
            }

            const [result] = await pool.query(
                'INSERT INTO comments (user_id, manga_id, chapter_number, parent_id, content, is_spoiler) VALUES (?, ?, ?, ?, ?, ?)',
                [req.user.id, mangaId, chapter || null, parentId || null, content, isSpoiler ? 1 : 0]
            );

            // Return the new comment structure immediately for UI
            const newComment = {
                id: result.insertId,
                user_id: req.user.id,
                username: req.user.username,
                content,
                parent_id: parentId || null,
                score: 0,
                user_vote: 0,
                created_at: new Date(),
                is_spoiler: isSpoiler ? 1 : 0
            };

            res.status(201).json(newComment);
        } catch (e) {
            console.error('Comment error:', e);
            res.status(500).json({ error: 'Failed to post comment' });
        }
    }
);

// Delete Comment
app.delete('/api/comments/:id', authenticateToken, async (req, res) => {
    try {
        const [comment] = await pool.query('SELECT user_id FROM comments WHERE id = ?', [req.params.id]);
        if (comment.length === 0) return res.status(404).send('Not found');

        // Only owner or admin (if we had roles) can delete
        if (comment[0].user_id !== req.user.id) {
            return res.status(403).send('Unauthorized');
        }

        await pool.query('DELETE FROM comments WHERE id = ?', [req.params.id]);
        res.sendStatus(200);
    } catch (e) {
        console.error(e);
        res.status(500).send('Server error');
    }
});

// Vote on Comment
app.post('/api/comments/:id/vote', authenticateToken, async (req, res) => {
    const { value } = req.body; // 1 (up), -1 (down), 0 (remove)
    const commentId = req.params.id;
    const userId = req.user.id;

    if (![1, -1, 0].includes(value)) return res.status(400).send('Invalid vote value');

    try {
        if (value === 0) {
            await pool.query('DELETE FROM comment_votes WHERE user_id = ? AND comment_id = ?', [userId, commentId]);
        } else {
            await pool.query(
                `INSERT INTO comment_votes (user_id, comment_id, value) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE value = ?`,
                [userId, commentId, value, value]
            );
        }
        res.sendStatus(200);
    } catch (e) {
        console.error("Vote error:", e);
        res.status(500).send('Server Error');
    }
});

// --- 😃 REACTIONS ---

// Get Reactions
app.get('/api/reactions/:mangaId', async (req, res) => {
    const { mangaId } = req.params;
    const chapter = req.query.chapter;
    // Resolve userId from JWT token (prevents spoofing via query param)
    let userId = 0;
    const authHeaderR = req.headers['authorization'];
    const tokenR = authHeaderR && authHeaderR.split(' ')[1];
    if (tokenR && JWT_SECRET) {
        try { const decoded = jwt.verify(tokenR, JWT_SECRET); userId = decoded.id; } catch (_) { }
    }

    let sql = `
        SELECT reaction_type, CAST(COUNT(*) AS SIGNED) as count,
        CAST(MAX(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS SIGNED) as user_reacted
        FROM manga_reactions
        WHERE manga_id = ?
    `;
    const params = [parseInt(userId), parseInt(mangaId)];

    if (chapter !== undefined && chapter !== null && chapter !== '') {
        sql += ` AND ABS(chapter_number - ?) < 0.01`;
        params.push(parseFloat(chapter));
    } else {
        sql += ` AND chapter_number IS NULL`;
    }

    sql += ` GROUP BY reaction_type`;

    try {
        const [rows] = await pool.query(sql, params);
        res.json(rows);
    } catch (e) {
        console.error("Get reactions error:", e);
        res.status(500).json({ error: 'Failed to fetch reactions' });
    }
});

// Toggle Reaction
app.post('/api/reactions', authenticateToken, apiLimiter, async (req, res) => {
    const { mangaId, chapter, reactionType } = req.body;
    const userId = req.user.id;

    if (!reactionType) return res.status(400).send('Reaction type is required');

    try {
        let checkSql = 'SELECT id FROM manga_reactions WHERE manga_id = ? AND user_id = ? AND reaction_type = ?';
        const checkParams = [mangaId, userId, reactionType];

        if (chapter !== undefined && chapter !== null && chapter !== '') {
            checkSql += ' AND ABS(chapter_number - ?) < 0.01';
            checkParams.push(parseFloat(chapter));
        } else {
            checkSql += ' AND chapter_number IS NULL';
        }

        const [existing] = await pool.query(checkSql, checkParams);

        if (existing.length > 0) {
            // Remove reaction
            await pool.query('DELETE FROM manga_reactions WHERE id = ?', [existing[0].id]);
            res.json({ action: 'removed' });
        } else {
            // Add reaction
            await pool.query(
                'INSERT INTO manga_reactions (manga_id, chapter_number, user_id, reaction_type) VALUES (?, ?, ?, ?)',
                [mangaId, chapter !== undefined && chapter !== '' ? parseFloat(chapter) : null, userId, reactionType]
            );
            res.json({ action: 'added' });
        }
    } catch (e) {
        console.error('Reaction toggle error:', e);
        res.status(500).send('Server error');
    }
});

// --- 📊 STATS (VIEWS & RATINGS) ---

// Increment View Count
app.post('/api/manga/:id/view',
    param('id').isInt(),
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: 'Invalid manga ID' });
        }

        try {
            await pool.query('UPDATE manga SET views = views + 1, last_synced_at = last_synced_at WHERE id = ?', [req.params.id]);
            cache.del(`manga:${req.params.id}`); // Invalidate cached detail so view count updates
            res.sendStatus(200);
        } catch (e) {
            console.error('View increment error:', e);
            res.status(500).json({ error: 'Failed to update views' });
        }
    }
);

// Update Rating
app.post('/api/manga/:id/rate',
    authenticateToken,
    apiLimiter,
    param('id').isInt(),
    body('rating').isInt({ min: 1, max: 5 }),
    async (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: 'Invalid rating (must be 1-5)' });
        }

        const { rating } = req.body;
        const mangaId = req.params.id;
        const userId = req.user.id;

        try {
            // 1. Insert or Update User's Rating
            await pool.query(
                `INSERT INTO manga_ratings (user_id, manga_id, rating) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE rating = VALUES(rating)`,
                [userId, mangaId, rating]
            );

            // 2. Calculate New Average
            const [avgResult] = await pool.query(
                'SELECT AVG(rating) as avgRating FROM manga_ratings WHERE manga_id = ?',
                [mangaId]
            );
            const newAverage = parseFloat(avgResult[0].avgRating || 0).toFixed(1);

            // 3. Update Manga Table
            await pool.query('UPDATE manga SET rating = ?, last_synced_at = last_synced_at WHERE id = ?', [newAverage, mangaId]);
            cache.del(`manga:${mangaId}`); // Invalidate cached detail so rating updates

            res.json({ success: true, rating: newAverage, userRating: rating });
        } catch (e) {
            console.error('Rating error:', e);
            res.status(500).json({ error: 'Failed to update rating' });
        }
    }
);

// --- 🚀 SERVE FRONTEND (PRODUCTION) ---
// --- 🚀 SERVE FRONTEND (PRODUCTION) ---
const DIST_DIR = path.join(__dirname, 'dist');
if (fs.existsSync(DIST_DIR)) {
    // Serve static assets with heavy caching
    app.use(express.static(DIST_DIR, {
        setHeaders: (res, path) => {
            if (path.endsWith('.html')) {
                // NEVER cache index.html so it always gets the latest Vite bundle hashes
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
            } else if (path.includes('/assets/')) {
                // Vite assets have unique hashes, safely cache them forever
                res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
        }
    }));

    // Catch-all route for SPA navigation (must also never cache)
    app.get('*', (req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
} else {
    app.get('/', (req, res) => res.send('✅ Backend Running (Run `npm run build` to serve frontend)'));
}

// Global error handler (keeps stack traces out of responses)
app.use((err, req, res, next) => {
    logger.error('Unhandled error', { message: err.message, stack: err.stack });
    if (res.headersSent) return next(err);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    logger.info(`Server running at http://localhost:${PORT}`);
    logger.info(`Serving manga files from: ${SUWAYOMI_DIR}`);
});
