
require('dotenv').config();

const express = require('express');
const db = require('./db');
const { auditTrail } = require('../../config/audit');

const app = express();

const PORT =
    Number(process.env.RECRUITMENT_PORT) || 3003;

const INTERNAL_KEY =
    process.env.RECRUITMENT_INTERNAL_KEY;

if (!INTERNAL_KEY || INTERNAL_KEY.length < 32) {
    throw new Error('Invalid recruitment internal key');
}

app.disable('x-powered-by');
app.use(auditTrail('recruitment'));
app.use(express.json({ limit: '16kb' }));

// Internal service protection
app.use((req, res, next) => {

    if (req.get('x-internal-key') !== INTERNAL_KEY) {
        return res.status(403).json({
            message: 'Access denied'
        });
    }

    res.set('Cache-Control', 'no-store');
    next();
});

// Verify session and role
function requireRole(...roles) {

    return async (req, res, next) => {

        try {

            const response = await fetch(
                `http://127.0.0.1:${process.env.AUTH_PORT || 3001}/me`,
                {
                    headers: {
                        'x-internal-key':
                            process.env.AUTH_INTERNAL_KEY,
                        'Cookie': req.headers.cookie || ''
                    },
                    signal: AbortSignal.timeout(5000)
                }
            );

            if (response.status === 401) {
                return res.status(401).json({
                    message: 'Please log in first'
                });
            }

            if (!response.ok) {
                return res.status(503).json({
                    message: 'Unable to verify session'
                });
            }

            req.user = await response.json();

            if (!roles.includes(req.user.role)) {
                return res.status(403).json({
                    message: 'Access denied'
                });
            }

            next();

        } catch (error) {

            res.status(503).json({
                message: 'Authentication service unavailable'
            });
        }
    };
}

// Validate record identifiers
function validId(value) {

    return /^\d+$/.test(String(value))
        && Number.isSafeInteger(Number(value))
        && Number(value) > 0;
}

// Validate job information
function validJob(job) {

    if (!job) return false;

    return typeof job.title === 'string'
        && job.title.trim().length >= 2
        && job.title.length <= 150
        && typeof job.company === 'string'
        && job.company.trim().length >= 2
        && job.company.length <= 150
        && typeof job.location === 'string'
        && job.location.trim().length >= 2
        && job.location.length <= 150
        && typeof job.salary === 'string'
        && job.salary.trim().length > 0
        && job.salary.length <= 100
        && typeof job.description === 'string'
        && job.description.trim().length >= 5
        && job.description.length <= 2000
        && [
            'Full Time',
            'Part Time',
            'Internship',
            'Contract'
        ].includes(job.type);
}

// Health check
app.get('/health', async (req, res) => {

    try {

        await db.execute('SELECT 1');

        res.json({
            status: 'ok',
            database: 'connected'
        });

    } catch (error) {

        res.status(503).json({
            message: 'Database unavailable'
        });
    }
});

// Public: retrieve and search jobs
app.get('/jobs', async (req, res) => {

    const search = req.query.search ?? '';

    if (typeof search !== 'string' || search.length > 100) {
        return res.status(400).json({
            message: 'Invalid search keyword'
        });
    }

    const keyword = '%' + search.trim() + '%';

    const [jobs] = await db.execute(
        `SELECT id, title, company, location,
                salary, type, description, employer_id
         FROM jobs
         WHERE is_active = TRUE
         AND (
             title LIKE ?
             OR company LIKE ?
             OR location LIKE ?
         )
         ORDER BY id DESC`,
        [keyword, keyword, keyword]
    );

    res.json(jobs);
});

// Employer: create job
app.post('/jobs',
    requireRole('employer'),
    async (req, res) => {

        const job = req.body;

        if (!validJob(job)) {
            return res.status(400).json({
                message: 'Invalid job details'
            });
        }

        const [result] = await db.execute(
            `INSERT INTO jobs
            (employer_id, title, company, location,
             salary, type, description)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.id,
                job.title.trim(),
                job.company.trim(),
                job.location.trim(),
                job.salary.trim(),
                job.type,
                job.description.trim()
            ]
        );

        req.auditTargetId = result.insertId;

        res.status(201).json({
            message: 'Job published successfully',
            id: result.insertId
        });
    }
);

// Employer: view own jobs
app.get('/jobs/mine',
    requireRole('employer'),
    async (req, res) => {

        const [jobs] = await db.execute(
            `SELECT * FROM jobs
             WHERE employer_id = ?
             ORDER BY id DESC`,
            [req.user.id]
        );

        res.json(jobs);
    }
);

// Employer: edit own job
app.put('/jobs/:id',
    requireRole('employer'),
    async (req, res) => {

        const job = req.body;

        if (!validId(req.params.id) || !validJob(job)) {
            return res.status(400).json({
                message: 'Invalid job details'
            });
        }

        const [result] = await db.execute(
            `UPDATE jobs
             SET title = ?, company = ?,
                 location = ?, salary = ?,
                 type = ?, description = ?
             WHERE id = ? AND employer_id = ?
             AND is_active = TRUE`,
            [
                job.title.trim(),
                job.company.trim(),
                job.location.trim(),
                job.salary.trim(),
                job.type,
                job.description.trim(),
                Number(req.params.id),
                req.user.id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Job unavailable or access denied'
            });
        }

        res.json({
            message: 'Job updated successfully'
        });
    }
);

// Employer: close own job
app.delete('/jobs/:id',
    requireRole('employer'),
    async (req, res) => {

        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid job ID'
            });
        }

        const [result] = await db.execute(
            `UPDATE jobs
             SET is_active = FALSE
             WHERE id = ? AND employer_id = ?
             AND is_active = TRUE`,
            [Number(req.params.id), req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Job unavailable or access denied'
            });
        }

        res.json({
            message: 'Job closed successfully'
        });
    }
);

// Apply for a job with document attachments

app.post(
    '/jobs/:id/apply',
    requireDocumentRole('applicant'),
    parseApplicationDocument,
    async (req, res) => {

        const jobId = Number(req.params.id);

        if (!Number.isSafeInteger(jobId) || jobId < 1) {

            return res.status(400).json({
                message: 'Invalid job ID'
            });

        }

        // Optional cover letter

        const coverLetter = req.body.length > 0
            ? req.body
            : null;

        if (
            coverLetter &&
            !isValidApplicationPDF(coverLetter)
        ) {

            return res.status(400).json({
                message: 'Invalid cover letter PDF'
            });

        }

        try {

            // Check job availability

            const [jobs] = await db.execute(
                `SELECT id
                 FROM jobs
                 WHERE id = ?
                 AND is_active = 1
                 AND employer_id IS NOT NULL`,
                [jobId]
            );

            if (jobs.length === 0) {

                return res.status(404).json({
                    message: 'Job is unavailable'
                });

            }

            // Check existing application

            const [existing] = await db.execute(
                `SELECT id
                 FROM applications
                 WHERE job_id = ?
                 AND applicant_id = ?`,
                [jobId, req.user.id]
            );

            if (existing.length > 0) {

                return res.status(409).json({
                    message: 'You have already applied for this job'
                });

            }

            // Retrieve the applicant's current resume
            // from the file upload microservice

            const resumeResponse = await fetch(
                `http://127.0.0.1:${
                    process.env.FILE_PORT || 3004
                }/resume/download`,
                {
                    headers: {
                        cookie: req.headers.cookie || '',
                        'x-internal-key':
                            process.env.FILE_INTERNAL_KEY
                    },
                    signal: AbortSignal.timeout(10000)
                }
            );

            if (resumeResponse.status === 404) {

                return res.status(409).json({
                    message: 'Please upload your resume before applying'
                });

            }

            if (!resumeResponse.ok) {

                return res.status(503).json({
                    message: 'Unable to retrieve your resume'
                });

            }

            const resume = Buffer.from(
                await resumeResponse.arrayBuffer()
            );

            // Validate retrieved resume

            if (!isValidApplicationPDF(resume)) {

                return res.status(400).json({
                    message: 'Your uploaded resume is invalid'
                });

            }

            // Save application and document copies together

            const [result] = await db.execute(
                `INSERT INTO applications (
                    job_id,
                    applicant_id,
                    cover_letter,
                    resume_pdf,
                    cover_letter_pdf,
                    status
                )
                SELECT
                    id,
                    ?,
                    '',
                    ?,
                    ?,
                    'Pending'
                FROM jobs
                WHERE id = ?
                AND is_active = 1
                AND employer_id IS NOT NULL`,
                [
                    req.user.id,
                    resume,
                    coverLetter,
                    jobId
                ]
            );

            if (result.affectedRows === 0) {

                return res.status(404).json({
                    message: 'Job is no longer available'
                });

            }

            res.status(201).json({
                message: 'Application submitted successfully',
                applicationId: result.insertId
            });

        } catch (error) {

            if (error.code === 'ER_DUP_ENTRY') {

                return res.status(409).json({
                    message: 'You have already applied for this job'
                });

            }

            console.error(
                'Application submission failed:',
                error.code || error.name
            );

            res.status(500).json({
                message: 'Unable to submit application'
            });

        }

    }
);

// Applicant: view own applications
app.get('/applications/me',
    requireRole('applicant'),
    async (req, res) => {

        const [applications] = await db.execute(
            `SELECT a.id, j.title, j.company,
                    a.status, a.applied_at
             FROM applications a
             JOIN jobs j ON a.job_id = j.id
             WHERE a.applicant_id = ?
             ORDER BY a.id DESC`,
            [req.user.id]
        );

        res.json(applications);
    }
);

// Employer: view applicants for own vacancy
app.get('/jobs/:id/applications',
    requireRole('employer'),
    async (req, res) => {

        if (!validId(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid job ID'
            });
        }

        const [jobs] = await db.execute(
            `SELECT id FROM jobs
             WHERE id = ? AND employer_id = ?`,
            [Number(req.params.id), req.user.id]
        );

        if (!jobs.length) {
            return res.status(404).json({
                message: 'Job unavailable or access denied'
            });
        }

        const [applications] = await db.execute(
            `SELECT a.id, a.applicant_id,
                    a.cover_letter, a.status,
                    a.applied_at,
                    (a.resume_pdf IS NOT NULL) AS has_resume,
                    (a.cover_letter_pdf IS NOT NULL) AS has_cover_letter
             FROM applications a
             JOIN jobs j ON a.job_id = j.id
             WHERE a.job_id = ?
             AND j.employer_id = ?`,
            [Number(req.params.id), req.user.id]
        );

        if (applications.length === 0) {
            return res.json([]);
        }

        // Retrieve unique applicant IDs

        const applicantIds = [...new Set(
            applications.map(
                application => Number(application.applicant_id)
            )
        )];

        const applicantNames = new Map();

        // Retrieve names from Authentication Microservice

        for (let i = 0; i < applicantIds.length; i += 100) {

            const response = await fetch(
                `http://127.0.0.1:${
                    process.env.AUTH_PORT || 3001
                }/internal/applicant-names`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',

                        'x-internal-key':
                            process.env.AUTH_INTERNAL_KEY,

                        'x-recruitment-key':
                            process.env.RECRUITMENT_INTERNAL_KEY,

                        'Cookie': req.headers.cookie || ''
                    },

                    body: JSON.stringify({
                        ids: applicantIds.slice(i, i + 100)
                    }),

                    signal: AbortSignal.timeout(5000)
                }
            );

            if (!response.ok) {
                return res.status(503).json({
                    message: 'Unable to retrieve applicant names'
                });
            }

            const users = await response.json();

            users.forEach(user => {
                applicantNames.set(
                    Number(user.id),
                    user.full_name
                );
            });
        }

        // Attach applicant names to application records

        const updatedApplications = applications.map(
            application => ({

                ...application,

                applicant_name: applicantNames.get(
                    Number(application.applicant_id)
                ) || 'Name unavailable'

            })
        );

        res.json(updatedApplications);
    }
);

// Employer: accept or reject own job application
app.patch('/applications/:id/status',
    requireRole('employer'),
    async (req, res) => {

        const status = req.body?.status;

        if (
            !validId(req.params.id) ||
            !['Accepted', 'Rejected'].includes(status)
        ) {
            return res.status(400).json({
                message: 'Invalid application status'
            });
        }

        const [result] = await db.execute(
            `UPDATE applications a
             JOIN jobs j ON a.job_id = j.id
             SET a.status = ?
             WHERE a.id = ?
             AND j.employer_id = ?
             AND a.status = 'Pending'`,
            [
                status,
                Number(req.params.id),
                req.user.id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Application unavailable or access denied'
            });
        }

        res.json({
            message: 'Application status updated'
        });
    }
);

const MAX_DOCUMENT_SIZE = 5 * 1024 * 1024;

const attachmentParser = express.raw({
    type: 'application/octet-stream',
    limit: MAX_DOCUMENT_SIZE,
    inflate: false
});

// Basic PDF validation

function isValidApplicationPDF(buffer) {

    return (
        Buffer.isBuffer(buffer) &&
        buffer.length >= 5 &&
        buffer.length <= MAX_DOCUMENT_SIZE &&
        buffer.subarray(0, 5).equals(
            Buffer.from('%PDF-')
        )
    );

}

// Parse optional binary cover letter

function parseApplicationDocument(req, res, next) {

    if (
        req.get('content-type') !==
        'application/octet-stream'
    ) {

        return res.status(415).json({
            message: 'Invalid document content type'
        });

    }

    attachmentParser(req, res, (error) => {

        if (error) {

            return res.status(error.status || 400).json({
                message: error.status === 413
                    ? 'Maximum document size is 5 MB'
                    : 'Invalid document upload'
            });

        }

        if (!Buffer.isBuffer(req.body)) {

            if (
                req.headers['content-length'] === '0' ||
                (
                    !req.headers['content-length'] &&
                    !req.headers['transfer-encoding']
                )
            ) {

                req.body = Buffer.alloc(0);

            } else {

                return res.status(400).json({
                    message: 'Invalid document upload'
                });

            }

        }

        next();

    });

}

function requireDocumentRole(requiredRole) {

    return async (req, res, next) => {

        try {

            const response = await fetch(
                `http://127.0.0.1:${
                    process.env.AUTH_PORT || 3001
                }/me`,
                {
                    headers: {
                        cookie: req.headers.cookie || '',
                        'x-internal-key':
                            process.env.AUTH_INTERNAL_KEY
                    },
                    signal: AbortSignal.timeout(5000)
                }
            );

            if (
                response.status === 401 ||
                response.status === 403
            ) {

                return res.status(401).json({
                    message: 'Authentication required'
                });

            }

            if (!response.ok) {

                throw new Error('Authentication unavailable');

            }

            const data = await response.json();

            const user = data.user || data;

            if (
                !Number.isSafeInteger(user.id) ||
                user.id < 1
            ) {

                return res.status(401).json({
                    message: 'Invalid session'
                });

            }

            if (user.role !== requiredRole) {

                return res.status(403).json({
                    message: 'Access denied'
                });

            }

            req.user = user;

            next();

        } catch (error) {

            res.status(503).json({
                message: 'Authentication service unavailable'
            });

        }

    };

}

// Generic error handler (Express 5)
app.use((error, req, res, next) => {

    console.error('Recruitment error:', error.code);
    console.error('Error message:', error.sqlMessage || error.message);

    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            message: 'You have already applied for this job'
        });
    }

    res.status(error.status === 400 ? 400 : 500).json({
        message: 'Unable to process request'
    });
});

// Download submitted application documents

app.get(
    '/applications/:id/documents/:type',
    requireDocumentRole('employer'),
    async (req, res) => {

        const applicationId = Number(req.params.id);
        const documentType = req.params.type;

        if (
            !Number.isSafeInteger(applicationId) ||
            applicationId < 1
        ) {

            return res.status(400).json({
                message: 'Invalid application ID'
            });

        }

        let column;
        let filename;

        // Only allow approved document types

        if (documentType === 'resume') {

            column = 'resume_pdf';
            filename = 'resume.pdf';

        } else if (documentType === 'cover-letter') {

            column = 'cover_letter_pdf';
            filename = 'cover-letter.pdf';

        } else {

            return res.status(400).json({
                message: 'Invalid document type'
            });

        }

        try {

            // Verify that the recruiter owns the job

            const [rows] = await db.execute(
                `SELECT a.${column} AS document
                 FROM applications a
                 INNER JOIN jobs j
                    ON a.job_id = j.id
                 WHERE a.id = ?
                 AND j.employer_id = ?`,
                [
                    applicationId,
                    req.user.id
                ]
            );

            if (
                rows.length === 0 ||
                !rows[0].document
            ) {

                return res.status(404).json({
                    message: 'Document not found'
                });

            }

            res.set({
                'Content-Type': 'application/pdf',
                'Content-Disposition':
                    `attachment; filename="${filename}"`,
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'no-store'
            });

            res.send(rows[0].document);

        } catch (error) {

            console.error(
                'Document download failed:',
                error.code
            );

            res.status(500).json({
                message: 'Unable to download document'
            });

        }

    }
);

app.listen(PORT, '127.0.0.1', () => {

    console.log(
        `Recruitment Service running on port ${PORT}`
    );
});
