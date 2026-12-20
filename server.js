require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Disable Express identification header
app.disable('x-powered-by');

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

                if (
                    origin &&
                    ![
                        `http://localhost:${PORT}`,
                        `http://127.0.0.1:${PORT}`
                    ].includes(origin)
                ) {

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

            if (
                origin &&
                ![
                    `http://localhost:${PORT}`,
                    `http://127.0.0.1:${PORT}`
                ].includes(origin)
            ) {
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
app.post('/api/jobs/:id/apply',
    recruitmentJSON, recruitmentProxy);

app.get('/api/applications/me',
    recruitmentProxy);

// Start server
app.listen(PORT, '127.0.0.1', () => {

    console.log(
        `GetJOBS is running at http://localhost:${PORT}`
    );

});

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

            if (
                origin &&
                ![
                    `http://localhost:${PORT}`,
                    `http://127.0.0.1:${PORT}`
                ].includes(origin)
            ) {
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
