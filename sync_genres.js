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

async function syncGenres() {
    console.log("🚀 Starting Genre Sync...");
    let connection;

    try {
        connection = await mysql.createConnection(DB_CONFIG);

        // 1. Create genres table if not exists
        await connection.query(`
            CREATE TABLE IF NOT EXISTS genres (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) UNIQUE NOT NULL,
                count INT DEFAULT 0
            )
        `);
        console.log("✅ Genres table checked/created.");

        // 2. Fetch all unique genres from manga table
        const [rows] = await connection.query('SELECT genres FROM manga');

        const genreMap = new Map();

        rows.forEach(row => {
            if (row.genres) {
                // Split by comma, trim, and filter empty
                const genres = row.genres.split(',').map(g => g.trim()).filter(g => g);

                genres.forEach(g => {
                    const currentCount = genreMap.get(g) || 0;
                    genreMap.set(g, currentCount + 1);
                });
            }
        });

        console.log(`📊 Found ${genreMap.size} unique genres.`);

        // 3. Clear existing counts (optional, or we can use upsert)
        // For simplicity and correctness, let's truncate and repopulate or UPSERT.
        // UPSERT is better to keep IDs if other tables reference it, but here we just use names.
        // Let's use INSERT ... ON DUPLICATE KEY UPDATE

        for (const [name, count] of genreMap) {
            await connection.query(
                `INSERT INTO genres (name, count) VALUES (?, ?) 
                 ON DUPLICATE KEY UPDATE count = VALUES(count)`,
                [name, count]
            );
        }

        console.log("✅ Genre sync complete!");

    } catch (err) {
        console.error("❌ Sync Error:", err);
    } finally {
        if (connection) await connection.end();
    }
}

syncGenres();
