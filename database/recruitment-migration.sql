USE getjobs_db;

ALTER TABLE jobs
ADD COLUMN employer_id INT NULL,
ADD COLUMN description VARCHAR(2000) NOT NULL DEFAULT '',
ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS applications (
    id INT AUTO_INCREMENT PRIMARY KEY,

    job_id INT NOT NULL,
    applicant_id INT NOT NULL,

    cover_letter VARCHAR(2000) DEFAULT '',

    status ENUM('Pending', 'Accepted', 'Rejected')
        NOT NULL DEFAULT 'Pending',

    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (job_id)
        REFERENCES jobs(id)
        ON DELETE RESTRICT,

    UNIQUE KEY unique_application (job_id, applicant_id)
);