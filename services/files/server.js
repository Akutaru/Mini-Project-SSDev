require('dotenv').config();

const network = require('../../config/network');
const express = require('express');
const path = require('path');
const fs = require('fs/promises');
const storage = require('./storage');
const crypto = require('crypto');
const { auditTrail } = require('../../config/audit');

const app = express();

const PORT = Number(process.env.FILE_PORT || 3004);

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const UPLOAD_DIR = path.resolve(
    __dirname,
    '../../data/resumes'
);

if (!process.env.FILE_INTERNAL_KEY ||
    !process.env.AUTH_INTERNAL_KEY) {

    throw new Error('Missing internal service keys');

}

app.disable('x-powered-by');
app.use(auditTrail('files'));

// Only allow requests from the API gateway

app.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');

    if (
        req.headers['x-internal-key'] !==
        process.env.FILE_INTERNAL_KEY
    ) {

        return res.status(403).json({
            message: 'Access denied'
        });

    }

    next();

});

// Verify authenticated applicant

async function requireApplicant(req, res, next) {

    try {

        const response = await fetch(
            `${network.auth}/me`,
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

        if (user.role !== 'applicant') {

            return res.status(403).json({
                message: 'Applicants only'
            });

        }

        req.user = user;

        next();

    } catch (error) {

        res.status(503).json({
            message: 'Authentication service unavailable'
        });

    }

}

// Parse binary PDF data

const parsePDF = express.raw({
    type: 'application/pdf',
    limit: MAX_FILE_SIZE,
    inflate: false
});

// Upload or replace resume

app.post(
    '/resume',
    requireApplicant,
    parsePDF,
    async (req, res) => {

        if (
            !req.is('application/pdf') ||
            !Buffer.isBuffer(req.body)
        ) {

            return res.status(415).json({
                message: 'Only PDF files are allowed'
            });

        }

        if (req.body.length > MAX_FILE_SIZE) {

            return res.status(413).json({
                message: 'Maximum file size is 5 MB'
            });

        }

        // Validate PDF file signature

        const signature = req.body
            .subarray(0, 5)
            .toString('ascii');

        if (signature !== '%PDF-') {

            return res.status(400).json({
                message: 'Invalid PDF file'
            });

        }

        try {

            await storage.saveResume(
                UPLOAD_DIR,
                req.user.id,
                req.body
            );

            res.json({
                message: 'Resume uploaded successfully'
            });

        } catch (error) {

            console.error(
                'Resume upload failed:',
                error.code || error.name
            );

            res.status(500).json({
                message: 'Unable to save resume'
            });

        }

    }
);

// Get resume information

app.get('/resume', requireApplicant, async (req, res) => {

    try {

        const file = await storage.getResumeInfo(
            UPLOAD_DIR,
            req.user.id
        );

        res.json({
            exists: true,
            filename: 'resume.pdf',
            size: file.size,
            updatedAt: file.mtime
        });

    } catch (error) {

        if (error.code === 'ENOENT') {

            return res.json({
                exists: false
            });

        }

        res.status(500).json({
            message: 'Unable to retrieve resume'
        });

    }

});

// Download resume

app.get(
    '/resume/download',
    requireApplicant,
    async (req, res) => {

        try {

            const file = await storage.readResume(
                UPLOAD_DIR,
                req.user.id
            );

            res.set('Content-Type', 'application/pdf');

            res.set(
                'Content-Disposition',
                'attachment; filename="resume.pdf"'
            );

            res.send(file);

        } catch (error) {

            if (error.code === 'ENOENT') {

                return res.status(404).json({
                    message: 'Resume not found'
                });

            }

            res.status(500).json({
                message: 'Unable to download resume'
            });

        }

    }
);

// Delete resume

app.delete(
    '/resume',
    requireApplicant,
    async (req, res) => {

        try {

            await storage.deleteResume(
                UPLOAD_DIR,
                req.user.id
            );

            res.json({
                message: 'Resume deleted successfully'
            });

        } catch (error) {

            if (error.code === 'ENOENT') {

                return res.status(404).json({
                    message: 'Resume not found'
                });

            }

            res.status(500).json({
                message: 'Unable to delete resume'
            });

        }

    }
);

// Handle upload errors

app.use((error, req, res, next) => {

    if (error.status === 413) {

        return res.status(413).json({
            message: 'Maximum file size is 5 MB'
        });

    }

    if (error.status === 415) {

        return res.status(415).json({
            message: 'Unsupported file encoding'
        });

    }

    res.status(500).json({
        message: 'File service error'
    });

});

// Start the file service

async function startServer() {

    await fs.mkdir(UPLOAD_DIR, {
        recursive: true,
        mode: 0o700
    });

    app.listen(PORT, network.bindHost, () => {

        console.log(
            `File upload service running on port ${PORT}`
        );

    });

}

startServer().catch((error) => {

    console.error('File service startup failed:', error.code);

    process.exit(1);

});