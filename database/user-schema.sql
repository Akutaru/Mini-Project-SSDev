CREATE DATABASE IF NOT EXISTS getjobs_user_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE getjobs_user_db;

CREATE TABLE IF NOT EXISTS profiles (
    user_id INT PRIMARY KEY,
    phone VARCHAR(20) DEFAULT '',
    bio VARCHAR(500) DEFAULT '',
    updated_at TIMESTAMP
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);