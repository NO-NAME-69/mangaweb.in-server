-- ============================================================
-- Run this script in MySQL as root/admin user
-- Creates a limited 'manga_user' account for the app to use
-- ============================================================

-- 1. Create the user (replace 'CHANGE_THIS_PASSWORD' with your chosen password)
CREATE USER IF NOT EXISTS 'manga_user'@'localhost' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';

-- 2. Grant only the permissions the app actually needs
GRANT SELECT, INSERT, UPDATE, DELETE ON manga_library.* TO 'manga_user'@'localhost';

-- 3. Apply the changes
FLUSH PRIVILEGES;

-- 4. Verify (optional - shows grants for the new user)
SHOW GRANTS FOR 'manga_user'@'localhost';
