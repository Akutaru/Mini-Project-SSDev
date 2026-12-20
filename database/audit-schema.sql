CREATE DATABASE IF NOT EXISTS getjobs_audit_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE getjobs_audit_db;

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    service VARCHAR(30) NOT NULL,

    action VARCHAR(50) NOT NULL,

    actor_id INT UNSIGNED NULL,

    target_id INT UNSIGNED NULL,

    status_code SMALLINT UNSIGNED NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_audit_created_at (created_at),
    INDEX idx_audit_action (action),
    INDEX idx_audit_actor (actor_id),
    INDEX idx_audit_service (service)
);