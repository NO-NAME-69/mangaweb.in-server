// PM2 Ecosystem Config — Production Cluster Mode
// Usage:
//   pm2 start ecosystem.config.cjs
//   pm2 save             (persist across reboots)
//   pm2 startup          (auto-start PM2 on boot)
//   pm2 monit            (live dashboard)
//   pm2 reload all       (zero-downtime reload after code changes)

module.exports = {
    apps: [
        {
            name: 'manga-server',
            script: './server.js',

            // --- CLUSTERING ---
            instances: '4',         // 4 of 16 threads — leaves 6-12 free for Suwayomi + OS
            exec_mode: 'cluster',  // Enable Node.js cluster mode (shared port)

            // --- ENVIRONMENT ---
            env: {
                NODE_ENV: 'production',
                PORT: 3000,
            },

            // --- MEMORY & RESTART ---
            max_memory_restart: '500M', // Restart worker if it exceeds 500MB RAM
            restart_delay: 1000,        // Wait 1s before restarting crashed worker
            max_restarts: 10,           // Give up after 10 rapid restarts

            // --- LOGGING ---
            error_file: './logs/pm2-error.log',
            out_file: './logs/pm2-out.log',
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
            merge_logs: true, // Merge logs from all 4 workers into one file

            // --- ZERO-DOWNTIME RELOAD ---
            // `pm2 reload manga-server` will restart workers one by one
            // so the server never goes down during a code update.
            wait_ready: false,
            listen_timeout: 5000,
        }
    ]
};
