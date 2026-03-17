import fs from 'fs-extra';
import path from 'path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// --- CONFIGURATION ---
const DB_CONFIG = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'manga_library'
};

// ⚠️ YOUR PATH (Ensure this matches server.js)
const DOWNLOADS_DIR = 'C:/Shubh/manga/library/mangas';

// UPDATED: Comprehensive list of image extensions
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.tiff'];

// --- MAIN LOGIC ---

async function sync() {
    console.log("🚀 Starting Sync Process...");
    let connection;

    try {
        connection = await mysql.createConnection(DB_CONFIG);

        if (!await fs.pathExists(DOWNLOADS_DIR)) {
            throw new Error(`Directory not found: ${DOWNLOADS_DIR}`);
        }

        const sources = await getDirectories(DOWNLOADS_DIR);

        for (const source of sources) {
            const sourcePath = path.join(DOWNLOADS_DIR, source);
            const mangaFolders = await getDirectories(sourcePath);

            console.log(`📂 Scanning Source: ${source} (${mangaFolders.length} manga found)`);

            for (const mangaFolder of mangaFolders) {
                await processManga(connection, source, mangaFolder, sourcePath);
            }
        }

        console.log("✅ Sync Complete!");

    } catch (err) {
        console.error("❌ Sync Error:", err);
    } finally {
        if (connection) await connection.end();
    }
}

async function processManga(conn, sourceName, mangaFolderName, sourcePath) {
    const mangaPath = path.join(sourcePath, mangaFolderName);

    // --- METADATA DETECTION ---
    let title = mangaFolderName;
    let author = 'Unknown';
    let artist = 'Unknown';
    let description = 'No description available locally.';
    let status = 'ongoing';
    let genres = '';

    // 1. Try details.json in manga root
    const jsonPath = path.join(mangaPath, 'details.json');
    if (await fs.pathExists(jsonPath)) {
        try {
            const details = await fs.readJson(jsonPath);
            if (details.title) title = details.title;
            if (details.author) author = details.author;
            if (details.artist) artist = details.artist;
            if (details.description) description = details.description;
            if (details.status) status = getStatusName(details.status);
            if (Array.isArray(details.genre)) genres = details.genre.join(',');
        } catch (e) { }
    }
    // 2. Try ComicInfo.xml in manga root
    else {
        const xmlPath = path.join(mangaPath, 'ComicInfo.xml');
        if (await fs.pathExists(xmlPath)) {
            try {
                const xmlData = await fs.readFile(xmlPath, 'utf8');
                const matchTitle = xmlData.match(/<Title>(.*?)<\/Title>/);
                const matchSummary = xmlData.match(/<Summary>(.*?)<\/Summary>/s);
                const matchWriter = xmlData.match(/<Writer>(.*?)<\/Writer>/);
                const matchGenre = xmlData.match(/<Genre>(.*?)<\/Genre>/);

                if (matchTitle) title = matchTitle[1];
                if (matchSummary) description = matchSummary[1].trim();
                if (matchWriter) author = matchWriter[1];
                if (matchGenre) genres = matchGenre[1];
            } catch (e) { }
        }
    }

    // 3. NEW: Try ComicInfo.xml from chapter folders (most common location)
    if (description === 'No description available locally.' || author === 'Unknown') {
        try {
            const chapterFolders = await getDirectories(mangaPath);

            // Try to find ComicInfo.xml in any chapter folder
            for (const chapFolder of chapterFolders) {
                if (chapFolder.startsWith('.')) continue;

                const fullChapPath = path.join(mangaPath, chapFolder);
                const xmlPath = path.join(fullChapPath, 'ComicInfo.xml');

                if (await fs.pathExists(xmlPath)) {
                    try {
                        const xmlData = await fs.readFile(xmlPath, 'utf8');

                        // Extract Series name (manga title)
                        const matchSeries = xmlData.match(/<Series>(.*?)<\/Series>/);
                        if (matchSeries && title === mangaFolderName) {
                            title = matchSeries[1].trim();
                        }

                        // Extract Summary (description) - use /s flag for multiline
                        const matchSummary = xmlData.match(/<Summary>(.*?)<\/Summary>/s);
                        if (matchSummary && description === 'No description available locally.') {
                            description = matchSummary[1].trim();
                        }

                        // Extract Writer (author)
                        const matchWriter = xmlData.match(/<Writer>(.*?)<\/Writer>/);
                        if (matchWriter && author === 'Unknown') {
                            author = matchWriter[1].trim();
                            artist = matchWriter[1].trim(); // Often same as author
                        }

                        // Extract Genre
                        const matchGenre = xmlData.match(/<Genre>(.*?)<\/Genre>/);
                        if (matchGenre && !genres) {
                            genres = matchGenre[1].trim();
                        }

                        // If we found all metadata, no need to check more chapters
                        if (description !== 'No description available locally.' &&
                            author !== 'Unknown' &&
                            genres) {
                            console.log(`   📖 Extracted metadata from ${chapFolder}/ComicInfo.xml`);
                            break;
                        }
                    } catch (e) {
                        // Continue to next chapter if this one fails
                    }
                }
            }
        } catch (e) {
            // If chapter scanning fails, continue with existing metadata
        }
    }

    // --- COVER DETECTION ---
    let coverUrl = null;
    let mangaFiles = [];
    try { mangaFiles = await fs.readdir(mangaPath); } catch (e) { }

    const baseNames = ['cover', 'thumbnail', 'folder', 'poster'];

    // Find cover image
    outerLoop:
    for (const base of baseNames) {
        for (const ext of IMAGE_EXTS) {
            const targetName = base + ext;
            const foundFile = mangaFiles.find(f => f.toLowerCase() === targetName.toLowerCase());

            if (foundFile) {
                const imgPath = path.join(mangaPath, foundFile);
                coverUrl = path.relative(DOWNLOADS_DIR, imgPath).replace(/\\/g, '/');
                break outerLoop;
            }
        }
    }

    // --- DATABASE SYNC ---
    const relativeMangaPath = path.relative(DOWNLOADS_DIR, mangaPath).replace(/\\/g, '/');
    const sourceMangaId = mangaFolderName;

    // UPSERT MANGA
    // UPSERT MANGA
    const [rows] = await conn.execute(
        `INSERT INTO manga 
        (source_name, source_manga_id, title, author, artist, description, status, genres, folder_path, cover_url) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE 
        title = IF(VALUES(title) != VALUES(source_manga_id), VALUES(title), title),
        author = IF(VALUES(author) != 'Unknown', VALUES(author), author),
        artist = IF(VALUES(artist) != 'Unknown', VALUES(artist), artist),
        description = IF(VALUES(description) != 'No description available locally.', VALUES(description), description),
        status = IF(VALUES(status) != 'ongoing', VALUES(status), status),
        genres = IF(VALUES(genres) != '', VALUES(genres), genres),
        folder_path = VALUES(folder_path),
        cover_url = IF(VALUES(cover_url) IS NOT NULL, VALUES(cover_url), cover_url),
        cover_url = IF(VALUES(cover_url) IS NOT NULL, VALUES(cover_url), cover_url)`,
        [sourceName, sourceMangaId, title, author, artist, description, status, genres, relativeMangaPath, coverUrl]
    );

    let dbMangaId = rows.insertId;
    if (!dbMangaId) {
        const [existing] = await conn.execute(
            'SELECT id FROM manga WHERE source_name = ? AND source_manga_id = ?',
            [sourceName, sourceMangaId]
        );
        dbMangaId = existing[0].id;
    }

    // --- PROCESS CHAPTERS ---
    const chapterFolders = await getDirectories(mangaPath);
    const chaptersToInsert = [];

    for (const chapFolder of chapterFolders) {
        if (chapFolder.startsWith('.')) continue;

        const fullChapPath = path.join(mangaPath, chapFolder);
        const relativeChapPath = path.relative(DOWNLOADS_DIR, fullChapPath).replace(/\\/g, '/');
        const chapNum = parseChapterNumber(chapFolder);

        if (chapNum === null) continue;

        let files = [];
        try { files = await fs.readdir(fullChapPath); } catch (e) { continue; }

        const pageCount = files.filter(f => IMAGE_EXTS.includes(path.extname(f).toLowerCase())).length;

        if (pageCount > 0) {
            chaptersToInsert.push([dbMangaId, chapNum, chapFolder, relativeChapPath, pageCount]);
        }
    }

    if (chaptersToInsert.length > 0) {
        // Use INSERT IGNORE instead of ON DUPLICATE KEY UPDATE to prevent index fragmentation
        // We only care about adding NEW chapters. Existing chapters don't change page count often enough to warrant rebuilding the index.
        const sql = `
            INSERT IGNORE INTO chapters (manga_id, chapter_number, title, folder_path, page_count)
            VALUES ?
        `;
        const [result] = await conn.query(sql, [chaptersToInsert]);

        // Update manga.last_synced_at ONLY if new chapters were actually added
        if (result.affectedRows > 0) {
            await conn.query('UPDATE manga SET last_synced_at = NOW() WHERE id = ?', [dbMangaId]);
            console.log(`   ✨ Added ${result.affectedRows} new chapters to manga ID ${dbMangaId}`);
        }
    }
}

// --- HELPERS ---

async function getDirectories(source) {
    const dirents = await fs.readdir(source, { withFileTypes: true });
    return dirents.filter(dirent => dirent.isDirectory()).map(dirent => dirent.name);
}

function parseChapterNumber(folderName) {
    const match = folderName.match(/(?:ch|chapter|c)[\s\._-]*([\d\.]+)/i);
    if (match) return parseFloat(match[1]);
    const simpleMatch = folderName.match(/([\d\.]+)/);
    if (simpleMatch) return parseFloat(simpleMatch[1]);
    return null;
}

function getStatusName(statusId) {
    const statuses = { 0: 'unknown', 1: 'ongoing', 2: 'completed', 3: 'licensed', 4: 'publishing_finished', 5: 'cancelled', 6: 'on_hiatus' };
    return statuses[statusId] || 'unknown';
}

sync();