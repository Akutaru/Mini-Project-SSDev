
require('dotenv').config();

const express = require('express');
const db = require('./db');

const app = express();

const PORT =
    Number(process.env.RECRUITMENT_PORT) || 3003;

const INTERNAL_KEY =
    process.env.RECRUITMENT_INTERNAL_KEY;

if (!INTERNAL_KEY || INTERNAL_KEY.length < 32) {
    throw new Error('Invalid recruitment internal key');
}

app.disable('x-powered-by');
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

// Applicant: submit application
app.post('/jobs/:id/apply',
    requireRole('applicant'),
    async (req, res) => {

        const coverLetter = req.body?.cover_letter ?? '';

        if (
            !validId(req.params.id) ||
            typeof coverLetter !== 'string' ||
            coverLetter.length > 2000
        ) {
            return res.status(400).json({
                message: 'Invalid application'
            });
        }

        const [result] = await db.execute(
            `INSERT INTO applications
            (job_id, applicant_id, cover_letter)
             SELECT id, ?, ?
             FROM jobs
             WHERE id = ?
             AND is_active = TRUE
             AND employer_id IS NOT NULL`,
            [
                req.user.id,
                coverLetter.trim(),
                Number(req.params.id)
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'Job is not accepting applications'
            });
        }

        res.status(201).json({
            message: 'Application submitted successfully'
        });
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
                    a.applied_at
             FROM applications a
             JOIN jobs j ON a.job_id = j.id
             WHERE a.job_id = ?
             AND j.employer_id = ?`,
            [Number(req.params.id), req.user.id]
        );

        res.json(applications);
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

// Generic error handler (Express 5)
app.use((error, req, res, next) => {

    console.error('Recruitment error:', error.code);

    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            message: 'You have already applied for this job'
        });
    }

    res.status(error.status === 400 ? 400 : 500).json({
        message: 'Unable to process request'
    });
});

app.listen(PORT, '127.0.0.1', () => {

    console.log(
        `Recruitment Service running on port ${PORT}`
    );
});
