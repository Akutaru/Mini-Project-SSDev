require('dotenv').config();

const express = require('express');

const db = require('./db');

const {
    isAllowedEvent,
    safeAuditId
} = require('../../config/audit');

const app = express();

const PORT = Number(process.env.AUDIT_PORT) || 3005;

const INTERNAL_KEY = process.env.AUDIT_INTERNAL_KEY;


// Validate configuration

if (
    !INTERNAL_KEY ||
    INTERNAL_KEY.length < 32 ||
    !process.env.AUTH_INTERNAL_KEY
) {

    throw new Error('Invalid audit service configuration');

}

app.disable('x-powered-by');


// Internal service protection

app.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    res.set('X-Content-Type-Options', 'nosniff');

    if (req.get('x-internal-key') !== INTERNAL_KEY) {

        return res.status(403).json({

            message: 'Access denied'

        });

    }

    next();

});

app.use(express.json({ limit: '4kb' }));


// Verify administrator session

async function requireAdmin(req, res, next) {

    try {

        const response = await fetch(

            `http://127.0.0.1:${
                process.env.AUTH_PORT || 3001
            }/me`,

            {

                headers: {

                    'x-internal-key':
                        process.env.AUTH_INTERNAL_KEY,

                    cookie: req.headers.cookie || ''

                },

                signal: AbortSignal.timeout(5000)

            }

        );

        if (response.status === 401) {

            return res.status(401).json({

                message: 'Authentication required'

            });

        }

        if (!response.ok) {

            return res.status(503).json({

                message: 'Unable to verify session'

            });

        }

        const user = await response.json();

        if (
            user.role !== 'admin' ||
            safeAuditId(user.id) === null
        ) {

            return res.status(403).json({

                message: 'Administrator access required'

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


// Internal endpoint: create audit event

app.post('/events', async (req, res) => {

    const {

        service,

        action,

        actor_id,

        target_id,

        status_code

    } = req.body || {};

    if (

        typeof service !== 'string' ||

        typeof action !== 'string' ||

        !isAllowedEvent(service, action) ||

        (
            actor_id !== null &&
            safeAuditId(actor_id) === null
        ) ||

        (
            target_id !== null &&
            safeAuditId(target_id) === null
        ) ||

        !Number.isInteger(status_code) ||

        status_code < 100 ||

        status_code > 599

    ) {

        return res.status(400).json({

            message: 'Invalid audit event'

        });

    }

    try {

        await db.execute(

            `INSERT INTO audit_logs (
                service,
                action,
                actor_id,
                target_id,
                status_code
            )
            VALUES (?, ?, ?, ?, ?)`,

            [
                service,
                action,
                actor_id,
                target_id,
                status_code
            ]

        );

        res.status(204).end();

    } catch (error) {

        console.error(

            'Audit database error:',

            error.code

        );

        res.status(500).json({

            message: 'Unable to save audit event'

        });

    }

});


// Administrator: retrieve audit logs

app.get('/events', requireAdmin, async (req, res) => {

    try {

        const [logs] = await db.execute(

            `SELECT
                id,
                service,
                action,
                actor_id,
                target_id,
                status_code,
                created_at
             FROM audit_logs
             ORDER BY id DESC
             LIMIT 100`

        );

        res.json(logs);

    } catch (error) {

        res.status(500).json({

            message: 'Unable to retrieve audit logs'

        });

    }

});


// Administrator: security monitoring statistics

app.get('/summary', requireAdmin, async (req, res) => {

    try {

        const [rows] = await db.execute(

            `SELECT

                COUNT(*) AS total_events,

                COALESCE(SUM(
                    CASE
                        WHEN status_code BETWEEN 200 AND 299
                        THEN 1 ELSE 0
                    END
                ), 0) AS successful_events,

                COALESCE(SUM(
                    CASE
                        WHEN action = 'LOGIN'
                        AND status_code >= 400
                        THEN 1 ELSE 0
                    END
                ), 0) AS failed_logins,

                COALESCE(SUM(
                    CASE
                        WHEN status_code = 403
                        THEN 1 ELSE 0
                    END
                ), 0) AS access_denied

             FROM audit_logs

             WHERE created_at >=
                CURRENT_TIMESTAMP - INTERVAL 24 HOUR`

        );

        res.json(rows[0]);

    } catch (error) {

        res.status(500).json({

            message: 'Unable to retrieve audit statistics'

        });

    }

});


// Generic error handler

app.use((error, req, res, next) => {

    res.status(
        [400, 413, 415].includes(error.status)
            ? error.status
            : 500
    ).json({

        message: 'Unable to process audit request'

    });

});


// Verify database connection and start server

async function startServer() {

    await db.execute('SELECT 1');

    app.listen(PORT, '127.0.0.1', () => {

        console.log(
            `Audit Logging Service running on port ${PORT}`
        );

    });

}

startServer().catch((error) => {

    console.error(
        'Audit service startup failed:',
        error.code || error.name
    );

    process.exit(1);

});