USE getjobs_db;

ALTER TABLE applications
ADD COLUMN resume_pdf MEDIUMBLOB NULL,
ADD COLUMN cover_letter_pdf MEDIUMBLOB NULL;