CREATE DATABASE IF NOT EXISTS getjobs_db;

USE getjobs_db;

CREATE TABLE IF NOT EXISTS jobs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    company VARCHAR(150) NOT NULL,
    location VARCHAR(150) NOT NULL,
    salary VARCHAR(100) NOT NULL,
    type ENUM(
        'Full Time',
        'Part Time',
        'Internship',
        'Contract'
    ) NOT NULL,
    employer_id INT NULL,
    description VARCHAR(2000) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO jobs
(id, title, company, location, salary, type)
VALUES
(1, 'Software Developer', 'Tech Solutions',
'Kuala Lumpur', 'RM 3500 - RM 5000', 'Full Time'),

(2, 'IT Support Technician', 'Digital Networks',
'Johor Bahru', 'RM 2500 - RM 3500', 'Full Time'),

(3, 'Graphic Designer', 'Creative Studio',
'Selangor', 'RM 2800 - RM 4000', 'Part Time')

ON DUPLICATE KEY UPDATE id = jobs.id;

CREATE TABLE IF NOT EXISTS applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL,
    applicant_id INT NOT NULL,

    cover_letter VARCHAR(2000) NOT NULL DEFAULT '',

    resume_pdf MEDIUMBLOB NULL,
    cover_letter_pdf MEDIUMBLOB NULL,

    status ENUM(
        'Pending',
        'Accepted',
        'Rejected'
    ) NOT NULL DEFAULT 'Pending',

    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_application_job
        FOREIGN KEY (job_id)
        REFERENCES jobs(id)
        ON DELETE RESTRICT,

    CONSTRAINT unique_job_application
        UNIQUE (job_id, applicant_id)
);