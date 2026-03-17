import fs from 'fs-extra';
import path from 'path';
import mysql from 'mysql2/promise';
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

// --- CONFIGURATION ---
const DB_CONFIG = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'manga_library'
};

const TACHIDESK_API = 'http://localhost:4567/api/v1';
const THUMBNAILS_DIR = 'C:/Shubh/manga/library/thumbnails';
const MANGAS_DIR = 'C:/Shubh/manga/library/mangas';

// Helper: Clean title for matching
function cleanTitle(title) {
    return title.trim().toLowerCase();
}

async function syncCovers() {
    console.log("🚀 Starting Cover Sync Process...");
    let connection;

    try {
        connection = await mysql.createConnection(DB_CONFIG);
        console.log("✅ Connected to database");

        // ==========================================
        // PHASE 1: FETCH FROM TACHIDESK API
        // ==========================================
        console.log("\n📡 Phase 1: Fetching from Tachidesk API...");

        const categoriesResponse = await fetch(`${TACHIDESK_API}/category`);
        if (!categoriesResponse.ok) {
            throw new Error(`Tachidesk API error: ${categoriesResponse.status}`);
        }
        const categories = await categoriesResponse.json();
        console.log(`   Found ${categories.length} categories`);

        const tachideskMangas = new Map();

        for (const cat of categories) {
            try {
                const mangaResponse = await fetch(`${TACHIDESK_API}/category/${cat.id}`);
                if (!mangaResponse.ok) continue;

                const mangasInCat = await mangaResponse.json();
                for (const manga of mangasInCat) {
                    if (manga.id) {
                        tachideskMangas.set(manga.id, manga);
                    }
                }
            } catch (err) {
                console.warn(`   ⚠️  Error fetching category ${cat.id}`);
            }
        }

        console.log(`   Total manga from Tachidesk: ${tachideskMangas.size}`);

        // ==========================================
        // PHASE 2: MATCH TITLES
        // ==========================================
        console.log("\n🔍 Phase 2: Matching titles...");

        const [mainDbRows] = await connection.query('SELECT id, title, folder_path FROM manga');
        const mainDbMap = new Map();

        for (const row of mainDbRows) {
            if (row.title) {
                mainDbMap.set(cleanTitle(row.title), row);
            }
        }
        console.log(`   Loaded ${mainDbMap.size} manga from database`);

        // ==========================================
        // PHASE 3: CREATE MAPPING TABLE
        // ==========================================
        console.log("\n💾 Phase 3: Creating mapping table...");

        await connection.query('DROP TABLE IF EXISTS manga_mapping');
        await connection.query(`
            CREATE TABLE manga_mapping (
                id INT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                thumbnail_filename VARCHAR(255),
                tachidesk_id INT,
                last_synced DATETIME
            )
        `);

        let mappedCount = 0;
        let skippedCount = 0;

        for (const [tachideskId, mangaData] of tachideskMangas) {
            const tachideskTitle = mangaData.title;
            if (!tachideskTitle) continue;

            const cleanTachideskTitle = cleanTitle(tachideskTitle);
            const mainDbRow = mainDbMap.get(cleanTachideskTitle);

            if (mainDbRow) {
                const thumbnailFilename = `${tachideskId}.webp`;

                await connection.query(`
                    INSERT INTO manga_mapping (id, title, thumbnail_filename, tachidesk_id, last_synced)
                    VALUES (?, ?, ?, ?, NOW())
                `, [mainDbRow.id, tachideskTitle, thumbnailFilename, tachideskId]);

                mappedCount++;
            } else {
                skippedCount++;
            }
        }

        console.log(`   ✅ Mapped: ${mappedCount}`);
        console.log(`   ⏭️  Skipped: ${skippedCount}`);

        // ==========================================
        // PHASE 4: INDEX & COPY THUMBNAILS
        // ==========================================
        console.log("\n📂 Phase 4: Copying thumbnails...");

        if (!await fs.pathExists(THUMBNAILS_DIR)) {
            console.warn(`   ⚠️  Thumbnails directory not found: ${THUMBNAILS_DIR}`);
        } else if (!await fs.pathExists(MANGAS_DIR)) {
            console.warn(`   ⚠️  Mangas directory not found: ${MANGAS_DIR}`);
        } else {
            // Build thumbnail map
            const thumbnailFiles = await fs.readdir(THUMBNAILS_DIR);
            const thumbnailMap = new Map();

            for (const file of thumbnailFiles) {
                const ext = path.extname(file);
                const base = path.basename(file, ext);
                if (!thumbnailMap.has(base)) {
                    thumbnailMap.set(base, file);
                }
            }
            console.log(`   Indexed ${thumbnailMap.size} thumbnails`);

            const [copyRows] = await connection.query(`
                SELECT 
                    m.id AS manga_id,
                    m.title,
                    m.folder_path,
                    mm.thumbnail_filename
                FROM manga m
                JOIN manga_mapping mm ON m.id = mm.id
                WHERE mm.thumbnail_filename IS NOT NULL
            `);

            console.log(`   Processing ${copyRows.length} covers`);

            let successCount = 0;
            let failCount = 0;

            for (const row of copyRows) {
                const { manga_id, title, folder_path, thumbnail_filename } = row;

                if (!folder_path) {
                    failCount++;
                    continue;
                }

                const expectedBase = path.basename(thumbnail_filename, path.extname(thumbnail_filename));
                const actualFilename = thumbnailMap.get(expectedBase);

                if (!actualFilename) {
                    console.warn(`   ❌ Missing: ${title} (${expectedBase})`);
                    failCount++;
                    continue;
                }

                const sourcePath = path.join(THUMBNAILS_DIR, actualFilename);
                const destinationDir = path.join(MANGAS_DIR, folder_path);

                await fs.ensureDir(destinationDir);

                const ext = path.extname(actualFilename).toLowerCase();
                const destinationFile = path.join(destinationDir, `cover${ext}`);

                try {
                    await fs.copy(sourcePath, destinationFile, { overwrite: true });

                    const relativeCoverPath = path.join(folder_path, `cover${ext}`).replace(/\\/g, '/');
                    await connection.query('UPDATE manga SET cover_url = ? WHERE id = ?', [relativeCoverPath, manga_id]);

                    successCount++;
                } catch (err) {
                    console.error(`   ❌ Failed: ${title}`);
                    failCount++;
                }
            }

            console.log(`\n   ✅ Copied: ${successCount}`);
            console.log(`   ❌ Failed: ${failCount}`);
        }

        console.log("\n🎉 Sync Complete!");

    } catch (err) {
        console.error("\n❌ Fatal Error:", err.message);
        if (err.code === 'ECONNREFUSED') {
            console.error("   💡 Make sure Tachidesk is running at http://localhost:4567");
        }
        console.error(err.stack);
    } finally {
        if (connection) await connection.end();
    }
}

syncCovers();
