require('dotenv').config();

const https = require('node:https');
const fs = require('node:fs');
const express = require('express');
const path = require('path');
const { auditTrail } = require('./config/audit');

const app = express();

app.disable('x-powered-by');

const helmet = require('helmet');

app.use(helmet({

    contentSecurityPolicy: {

        directives: {

            defaultSrc: ["'self'"],

            scriptSrc: ["'self'"],

            scriptSrcAttr: ["'none'"],

            styleSrc: ["'self'", "'unsafe-inline'"],

            imgSrc: ["'self'", "data:"],

            connectSrc: ["'self'"],

            objectSrc: ["'none'"],

            frameAncestors: ["'none'"],

            upgradeInsecureRequests: null

        }

    },

    frameguard: {

        action: 'deny'

    },

    referrerPolicy: {

        policy: 'no-referrer'

    },

    strictTransportSecurity: false

}));

const PORT = Number(process.env.PORT) || 3000;

const HTTPS_ENABLED =
    process.env.HTTPS_ENABLED === 'true';

const PROTOCOL = HTTPS_ENABLED
    ? 'https'
    : 'http';

const ALLOWED_ORIGINS = new Set([

    `${PROTOCOL}://localhost:${PORT}`,

    `${PROTOCOL}://127.0.0.1:${PORT}`

]);

// File request rate limiter

const fileRateLimit =
    require('express-rate-limit').rateLimit;

const fileLimiter = fileRateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Too many file requests. Try again later.'
    }
});

// Disable Express identification header
app.disable('x-powered-by');
app.use(auditTrail('gateway'));

// Serve frontend files
app.use(express.static(
    path.join(__dirname, 'public')
));

// Homepage route
app.get('/', (req, res) => {
    res.sendFile(
        path.join(__dirname, 'public', 'index.html')
    );
});

// Prevent caching of API responses

app.use('/api', (req, res, next) => {

    res.setHeader('Cache-Control', 'no-store');

    next();

});

// User Management API gateway
app.all(
    '/api/users/profile',
    express.json({ limit: '16kb' }),
    async (req, res) => {

        try {

            if (!['GET', 'POST'].includes(req.method)) {

                return res.status(405).json({
                    message: 'Method not allowed'
                });
            }

            if (req.method === 'POST') {

                const origin = req.get('origin');

                if (origin && !ALLOWED_ORIGINS.has(origin)) {

                    return res.status(403).json({

                        message: 'Invalid request origin'

                    });

                }

                if (
                    req.get('x-getjobs-request') !== '1' ||
                    !req.is('application/json')
                ) {

                    return res.status(403).json({
                        message: 'Invalid request'
                    });
                }
            }

            const response = await fetch(
                `http://127.0.0.1:${process.env.USER_PORT || 3002}/profile`,
                {

                    method: req.method,

                    headers: {
                        'Content-Type': 'application/json',
                        'x-internal-key':
                            process.env.USER_INTERNAL_KEY,

                        'Cookie': req.headers.cookie || ''
                    },

                    body: req.method === 'POST'
                        ? JSON.stringify(req.body || {})
                        : undefined,

                    signal: AbortSignal.timeout(10000)
                }
            );

            const data = await response.json();

            res.set('Cache-Control', 'no-store');

            res.status(response.status).json(data);

        } catch (error) {

            res.status(503).json({
                message: 'User Management Service unavailable'
            });
        }
    }
);


// Recruitment API Gateway

async function recruitmentProxy(req, res) {

    try {

        // Protect state-changing requests
        if (req.method !== 'GET') {

            const origin = req.get('origin');

            if (origin && !ALLOWED_ORIGINS.has(origin)) {

                return res.status(403).json({
                    message: 'Invalid request origin'
                });
            }

            if (
                req.get('x-getjobs-request') !== '1' ||
                !req.is('application/json')
            ) {
                return res.status(403).json({
                    message: 'Invalid request'
                });
            }
        }

        const requestURL = new URL(
            req.originalUrl,
            'http://localhost'
        );

        const servicePath = req.path.slice(4);

        const response = await fetch(
            `http://127.0.0.1:${process.env.RECRUITMENT_PORT || 3003}`
            + servicePath + requestURL.search,
            {
                method: req.method,

                headers: {
                    'Content-Type': 'application/json',
                    'x-internal-key':
                        process.env.RECRUITMENT_INTERNAL_KEY,
                    'Cookie': req.headers.cookie || ''
                },

                body: req.method === 'GET'
                    ? undefined
                    : JSON.stringify(req.body || {}),

                signal: AbortSignal.timeout(10000)
            }
        );

        res.set('Cache-Control', 'no-store');

        res.status(response.status).json(
            await response.json()
        );

    } catch (error) {

        res.status(503).json({
            message: 'Recruitment Service unavailable'
        });
    }
}

const recruitmentJSON = express.json({
    limit: '16kb'
});

// Public endpoints
app.get('/api/health', recruitmentProxy);
app.get('/api/jobs', recruitmentProxy);

// Employer endpoints
app.get('/api/jobs/mine', recruitmentProxy);

app.post('/api/jobs',
    recruitmentJSON, recruitmentProxy);

app.put('/api/jobs/:id',
    recruitmentJSON, recruitmentProxy);

app.delete('/api/jobs/:id',
    recruitmentJSON, recruitmentProxy);

app.get('/api/jobs/:id/applications',
    recruitmentProxy);

app.patch('/api/applications/:id/status',
    recruitmentJSON, recruitmentProxy);

// Applicant endpoints
app.post(
    '/api/jobs/:id/apply',
    fileLimiter,
    protectFileRequest,
    parseApplicationUpload,
    (req, res) => {

        return applicationDocumentProxy(
            req,
            res,
            `/jobs/${encodeURIComponent(req.params.id)}/apply`
        );

    }
);

app.get(
    '/api/applications/:id/documents/:type',
    fileLimiter,
    (req, res) => {

        const id = encodeURIComponent(req.params.id);
        const type = encodeURIComponent(req.params.type);

        return applicationDocumentProxy(
            req,
            res,
            `/applications/${id}/documents/${type}`
        );

    }
);

app.get('/api/applications/me',
    recruitmentProxy);

// Authentication API gateway
app.all('/api/auth/:action',
    express.json({ limit: '16kb' }),
    async (req, res) => {

    try {

        const allowedRoutes = {
            register: 'POST',
            login: 'POST',
            logout: 'POST',
            me: 'GET',
            password: 'POST',
            accounts: 'GET',
            role: 'POST'
        };

        const action = req.params.action;

        if (
            !Object.hasOwn(allowedRoutes, action) ||
            allowedRoutes[action] !== req.method
        ) {
            return res.status(404).json({
                message: 'Route not found'
            });
        }

        // Basic CSRF protection for state-changing requests
        if (req.method === 'POST') {

            const origin = req.get('origin');

            if (origin && !ALLOWED_ORIGINS.has(origin)) {

                return res.status(403).json({
                    message: 'Invalid request origin'
                });

            }

            if (
                req.get('x-getjobs-request') !== '1' ||
                !req.is('application/json')
            ) {
                return res.status(403).json({
                    message: 'Invalid request'
                });
            }
        }

        const response = await fetch(
            `http://127.0.0.1:${process.env.AUTH_PORT || 3001}/${action}`,
            {
                method: req.method,

                headers: {
                    'Content-Type': 'application/json',
                    'x-internal-key': process.env.AUTH_INTERNAL_KEY,
                    'Cookie': req.headers.cookie || ''
                },

                body: req.method === 'POST'
                    ? JSON.stringify(req.body || {})
                    : undefined,

                signal: AbortSignal.timeout(5000)
            }
        );

        const cookie = response.headers.get('set-cookie');

        if (cookie) {
            res.setHeader('Set-Cookie', cookie);
        }

        res.set('Cache-Control', 'no-store');

        const data = await response.json();

        res.status(response.status).json(data);

    } catch (error) {

        res.status(503).json({
            message: 'Authentication service unavailable'
        });
    }
});

// File Upload Microservice

const FILE_PORT = Number(process.env.FILE_PORT || 3004);

const fileBodyParser = express.raw({
    type: 'application/pdf',
    limit: 5 * 1024 * 1024,
    inflate: false
});

app.use('/api/files', fileLimiter);

// Protect file-changing requests

// Protect file-changing requests

function protectFileRequest(req, res, next) {

    const origin = req.headers.origin;

    if (origin && !ALLOWED_ORIGINS.has(origin)) {

        return res.status(403).json({
            message: 'Invalid request origin'
        });

    }

    if (req.headers['x-getjobs-request'] !== '1') {

        return res.status(403).json({
            message: 'Invalid request'
        });

    }

    next();

}

// Parse file upload requests

function parseFileUpload(req, res, next) {

    if (!req.is('application/pdf')) {

        return res.status(415).json({
            message: 'Only PDF files are allowed'
        });

    }

    fileBodyParser(req, res, (error) => {

        if (error) {

            return res.status(error.status || 400).json({
                message: error.status === 413
                    ? 'Maximum file size is 5 MB'
                    : 'Invalid upload request'
            });

        }

        if (!Buffer.isBuffer(req.body)) {

            return res.status(400).json({
                message: 'No PDF file provided'
            });

        }

        next();

    });

}

// Forward requests to file microservice

async function fileProxy(req, res, endpoint) {

    try {

        const headers = {
            'x-internal-key': process.env.FILE_INTERNAL_KEY,
            cookie: req.headers.cookie || ''
        };

        const options = {
            method: req.method,
            headers,
            signal: AbortSignal.timeout(15000)
        };

        if (req.method === 'POST') {

            headers['Content-Type'] = 'application/pdf';

            options.body = req.body;

        }

        const response = await fetch(
            `http://127.0.0.1:${FILE_PORT}${endpoint}`,
            options
        );

        const contentType = response.headers.get(
            'content-type'
        );

        const disposition = response.headers.get(
            'content-disposition'
        );

        if (contentType) {

            res.set('Content-Type', contentType);

        }

        if (disposition) {

            res.set('Content-Disposition', disposition);

        }

        res.set('Cache-Control', 'no-store');

        res.set('X-Content-Type-Options', 'nosniff');

        const body = Buffer.from(
            await response.arrayBuffer()
        );

        res.status(response.status).send(body);

    } catch (error) {

        console.error('File service unavailable');

        res.status(503).json({
            message: 'File service unavailable'
        });

    }

}

// File Upload REST API

app.get('/api/files/resume', (req, res) => {

    return fileProxy(req, res, '/resume');

});

app.post(
    '/api/files/resume',
    protectFileRequest,
    parseFileUpload,
    (req, res) => {

        return fileProxy(req, res, '/resume');

    }
);

app.get('/api/files/resume/download', (req, res) => {

    return fileProxy(req, res, '/resume/download');

});

app.delete(
    '/api/files/resume',
    protectFileRequest,
    (req, res) => {

        return fileProxy(req, res, '/resume');

    }
);

const applicationDocumentParser = express.raw({
    type: 'application/octet-stream',
    limit: 5 * 1024 * 1024,
    inflate: false
});

function parseApplicationUpload(req, res, next) {

    if (
        req.get('content-type') !==
        'application/octet-stream'
    ) {

        return res.status(415).json({
            message: 'Invalid document content type'
        });

    }

    applicationDocumentParser(req, res, (error) => {

        if (error) {

            return res.status(error.status || 400).json({
                message: error.status === 413
                    ? 'Maximum cover letter size is 5 MB'
                    : 'Invalid upload request'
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
                    message: 'Invalid upload request'
                });

            }

        }

        next();

    });

}

async function applicationDocumentProxy(req, res, endpoint) {

    try {

        const headers = {
            cookie: req.headers.cookie || '',
            'x-internal-key':
                process.env.RECRUITMENT_INTERNAL_KEY
        };

        const options = {
            method: req.method,
            headers,
            signal: AbortSignal.timeout(30000)
        };

        if (req.method === 'POST') {

            headers['Content-Type'] =
                'application/octet-stream';

            options.body = req.body;

        }

        const response = await fetch(
            `http://127.0.0.1:${
                process.env.RECRUITMENT_PORT || 3003
            }${endpoint}`,
            options
        );

        const contentType = response.headers.get(
            'content-type'
        );

        const disposition = response.headers.get(
            'content-disposition'
        );

        if (contentType) {

            res.set('Content-Type', contentType);

        }

        if (disposition) {

            res.set('Content-Disposition', disposition);

        }

        res.set('Cache-Control', 'no-store');

        res.set('X-Content-Type-Options', 'nosniff');

        const body = Buffer.from(
            await response.arrayBuffer()
        );

        res.status(response.status).send(body);

    } catch (error) {

        res.status(503).json({
            message: 'Recruitment service unavailable'
        });

    }

}

// Audit Logging API Gateway

async function auditProxy(req, res, endpoint) {

    try {

        const response = await fetch(

            `http://127.0.0.1:${
                process.env.AUDIT_PORT || 3005
            }${endpoint}`,

            {

                headers: {

                    'x-internal-key':
                        process.env.AUDIT_INTERNAL_KEY,

                    cookie: req.headers.cookie || ''

                },

                signal: AbortSignal.timeout(10000)

            }

        );

        const data = await response.json();

        res.set('Cache-Control', 'no-store');

        res.status(response.status).json(data);

    } catch (error) {

        res.status(503).json({

            message: 'Audit Logging Service unavailable'

        });

    }

}


// Administrator: retrieve audit events

app.get('/api/audit/events', (req, res) => {

    return auditProxy(req, res, '/events');

});


// Administrator: retrieve security statistics

app.get('/api/audit/summary', (req, res) => {

    return auditProxy(req, res, '/summary');

});

// Start API Gateway

if (HTTPS_ENABLED) {

    const httpsOptions = {

        key: fs.readFileSync(
            process.env.HTTPS_KEY_PATH
        ),

        cert: fs.readFileSync(
            process.env.HTTPS_CERT_PATH
        ),

        minVersion: 'TLSv1.2'

    };

    https.createServer(httpsOptions, app)
        .listen(PORT, '127.0.0.1', () => {

            console.log(
                `GetJOBS is running at https://localhost:${PORT}`
            );

        });

} else {

    app.listen(PORT, '127.0.0.1', () => {

        console.warn(
            'WARNING: HTTPS is disabled. Local development only.'
        );

        console.log(
            `GetJOBS is running at http://localhost:${PORT}`
        );

    });

}