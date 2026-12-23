
require('dotenv').config();

const network = require('../../config/network');
const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const db = require('./db');
const { auditTrail } = require('../../config/audit');

const app = express();
const PORT = Number(process.env.AUTH_PORT) || 3001;

const INTERNAL_KEY = process.env.AUTH_INTERNAL_KEY;

if (!INTERNAL_KEY || INTERNAL_KEY.length < 32) {
    throw new Error('AUTH_INTERNAL_KEY is missing or invalid');
}

app.disable('x-powered-by');
app.use(auditTrail('auth'));
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

// Only allow requests from the API gateway
app.use((req, res, next) => {

    if (req.get('x-internal-key') !== INTERNAL_KEY) {
        return res.status(403).json({
            message: 'Access denied'
        });
    }

    res.set('Cache-Control', 'no-store');
    next();
});

// Limit repeated login and registration attempts
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: {
        message: 'Too many attempts. Try again later.'
    }
});

// Local development cookie settings
const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.HTTPS_ENABLED === 'true',
    path: '/'
};

function hashToken(token) {
    return crypto.createHash('sha256')
        .update(token)
        .digest('hex');
}

function validEmail(email) {
    return typeof email === 'string' &&
        email.length <= 255 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Used to reduce differences in login timing
const dummyHash = bcrypt.hashSync(
    crypto.randomBytes(32).toString('hex'),
    12
);

// Registration
app.post('/register', authLimiter, async (req, res) => {
    try {

        const { full_name, email, password, role } =
            req.body || {};

        if (
            typeof full_name !== 'string' ||
            full_name.trim().length < 2 ||
            full_name.length > 100 ||
            !validEmail(email) ||
            typeof password !== 'string' ||
            password.length < 12 ||
            Buffer.byteLength(password, 'utf8') > 72 ||
            !/[A-Z]/.test(password) ||
            !/[a-z]/.test(password) ||
            !/[0-9]/.test(password) ||
            !/[^a-zA-Z0-9]/.test(password) ||
            !['applicant', 'employer'].includes(role)
        ) {
            return res.status(400).json({
                message: 'Invalid registration details'
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await db.execute(
            `INSERT INTO users
            (full_name, email, password_hash, role)
            VALUES (?, ?, ?, ?)`,
            [
                full_name.trim(),
                email.trim().toLowerCase(),
                passwordHash,
                role
            ]
        );

        req.auditActorId = result.insertId;
        res.status(201).json({
            message: 'Registration successful'
        });

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Unable to create account with this email'
            });
        }

        res.status(500).json({
            message: 'Registration failed'
        });
    }
});

// Login
app.post('/login', authLimiter, async (req, res) => {
    try {

        const { email, password } = req.body || {};

        if (
            !validEmail(email) ||
            typeof password !== 'string' ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(400).json({
                message: 'Invalid login details'
            });
        }

        const [users] = await db.execute(
            `SELECT id, full_name, password_hash, role
             FROM users WHERE email = ?`,
            [email.trim().toLowerCase()]
        );

        const user = users[0];

        const validPassword = await bcrypt.compare(
            password,
            user ? user.password_hash : dummyHash
        );

        if (!user || !validPassword) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        // Remove old session when logging in again
        const oldToken = req.cookies.getjobs_session;

        if (typeof oldToken === 'string') {
            await db.execute(
                'DELETE FROM sessions WHERE token_hash = ?',
                [hashToken(oldToken)]
            );
        }

        await db.execute(
            'DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()'
        );

        const token = crypto.randomBytes(32).toString('hex');

        await db.execute(
            `INSERT INTO sessions
            (token_hash, user_id, expires_at)
            VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))`,
            [hashToken(token), user.id]
        );

        res.cookie('getjobs_session', token, {
            ...cookieOptions,
            maxAge: 30 * 60 * 1000
        });

        req.auditActorId = user.id;
        res.json({
            message: 'Login successful',
            full_name: user.full_name,
            role: user.role
        });

    } catch (error) {

        res.status(500).json({
            message: 'Login failed'
        });
    }
});

// Check the current session
app.get('/me', async (req, res) => {
    try {

        const token = req.cookies.getjobs_session;

        if (typeof token !== 'string') {
            return res.status(401).json({
                message: 'Not authenticated'
            });
        }

        const [users] = await db.execute(
            `SELECT u.id, u.full_name, u.email, u.role
             FROM sessions s
             JOIN users u ON s.user_id = u.id
             WHERE s.token_hash = ?
             AND s.expires_at > UTC_TIMESTAMP()`,
            [hashToken(token)]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: 'Session expired'
            });
        }

        res.json(users[0]);

    } catch (error) {

        res.status(500).json({
            message: 'Unable to verify session'
        });
    }
});

// Logout
// Logout

app.post('/logout', async (req, res) => {

    try {

        const token = req.cookies.getjobs_session;

        if (typeof token === 'string') {

            const tokenHash = hashToken(token);

            const [sessions] = await db.execute(

                `SELECT user_id
                 FROM sessions
                 WHERE token_hash = ?
                 AND expires_at > UTC_TIMESTAMP()`,

                [tokenHash]

            );

            if (sessions.length > 0) {

                req.auditActorId = sessions[0].user_id;

            }

            await db.execute(

                'DELETE FROM sessions WHERE token_hash = ?',

                [tokenHash]

            );

        }

        res.clearCookie(
            'getjobs_session',
            cookieOptions
        );

        res.json({

            message: 'Logout successful'

        });

    } catch (error) {

        res.status(500).json({

            message: 'Logout failed'

        });

    }

});

// Verify active session
async function requireSession(req, res, next) {

    try {

        const token = req.cookies.getjobs_session;

        if (typeof token !== 'string') {
            return res.status(401).json({
                message: 'Not authenticated'
            });
        }

        const [users] = await db.execute(
            `SELECT u.id, u.full_name, u.email, u.role
             FROM sessions s
             JOIN users u ON s.user_id = u.id
             WHERE s.token_hash = ?
             AND s.expires_at > UTC_TIMESTAMP()`,
            [hashToken(token)]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: 'Session expired'
            });
        }

        req.user = users[0];

        next();

    } catch (error) {

        res.status(500).json({
            message: 'Unable to verify session'
        });
    }
}

// Role-Based Access Control
function requireRole(...allowedRoles) {

    return (req, res, next) => {

        if (
            !req.user ||
            !allowedRoles.includes(req.user.role)
        ) {
            return res.status(403).json({
                message: 'Access denied'
            });
        }

        next();
    };
}

app.post(
    '/internal/applicant-names',

    requireSession,
    requireRole('employer'),

    async (req, res) => {

        if (
            !process.env.RECRUITMENT_INTERNAL_KEY ||
            req.get('x-recruitment-key') !==
                process.env.RECRUITMENT_INTERNAL_KEY
        ) {
            return res.status(403).json({
                message: 'Access denied'
            });
        }

        const ids = req.body?.ids;

        if (
            !Array.isArray(ids) ||
            ids.length === 0 ||
            ids.length > 100 ||
            !ids.every(id =>
                Number.isSafeInteger(id) && id > 0
            )
        ) {
            return res.status(400).json({
                message: 'Invalid applicant IDs'
            });
        }

        try {

            const placeholders =
                ids.map(() => '?').join(',');

            const [users] = await db.execute(
                `SELECT id, full_name
                 FROM users
                 WHERE id IN (${placeholders})`,
                ids
            );

            res.json(users);

        } catch (error) {

            res.status(500).json({
                message: 'Unable to retrieve applicant names'
            });

        }
    }
);

// Administrator: retrieve registered accounts
app.get(
    '/accounts',
    requireSession,
    requireRole('admin'),
    async (req, res) => {

        try {

            const [users] = await db.execute(
                `SELECT id, full_name, email,
                        role, created_at
                 FROM users
                 ORDER BY id DESC`
            );

            res.json(users);

        } catch (error) {

            res.status(500).json({
                message: 'Unable to retrieve accounts'
            });
        }
    }
);

// Administrator: update user role
app.post(
    '/role',
    requireSession,
    requireRole('admin'),
    async (req, res) => {

        const { user_id, role } = req.body || {};

        if (
            !Number.isSafeInteger(user_id) ||
            user_id <= 0 ||
            user_id === req.user.id ||
            !['applicant', 'employer'].includes(role)
        ) {
            return res.status(400).json({
                message: 'Invalid role modification'
            });
        }

        let connection;

        try {

            connection = await db.getConnection();

            await connection.beginTransaction();

            const [result] = await connection.execute(
                `UPDATE users
                 SET role = ?
                 WHERE id = ?
                 AND role != 'admin'`,
                [role, user_id]
            );

            if (result.affectedRows === 0) {

                await connection.rollback();

                return res.status(404).json({
                    message: 'Account unavailable'
                });
            }

            await connection.execute(
                'DELETE FROM sessions WHERE user_id = ?',
                [user_id]
            );

            await connection.commit();
            
            req.auditTargetId = user_id;

            res.json({
                message: 'User role updated successfully'
            });

        } catch (error) {

            if (connection) {
                await connection.rollback().catch(() => {});
            }

            res.status(500).json({
                message: 'Unable to modify role'
            });

        } finally {

            if (connection) {
                connection.release();
            }
        }
    }
);


const passwordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: {
        message: 'Too many password change attempts'
    }
});

app.post(
    '/password',
    requireSession,
    passwordLimiter,
    async (req, res) => {

        const { current_password, new_password } =
            req.body || {};

        if (
            typeof current_password !== 'string' ||
            Buffer.byteLength(current_password, 'utf8') > 72 ||
            typeof new_password !== 'string' ||
            new_password.length < 12 ||
            Buffer.byteLength(new_password, 'utf8') > 72 ||
            !/[A-Z]/.test(new_password) ||
            !/[a-z]/.test(new_password) ||
            !/[0-9]/.test(new_password) ||
            !/[^a-zA-Z0-9]/.test(new_password) ||
            current_password === new_password
        ) {

            return res.status(400).json({
                message: 'Invalid new password'
            });
        }

        let connection;

        try {

            connection = await db.getConnection();

            await connection.beginTransaction();

            const [users] = await connection.execute(
                `SELECT password_hash
                 FROM users
                 WHERE id = ?
                 FOR UPDATE`,
                [req.user.id]
            );

            if (users.length === 0) {

                await connection.rollback();

                return res.status(401).json({
                    message: 'Account unavailable'
                });
            }

            const validPassword = await bcrypt.compare(
                current_password,
                users[0].password_hash
            );

            if (!validPassword) {

                await connection.rollback();

                return res.status(403).json({
                    message: 'Incorrect current password'
                });
            }

            const passwordHash = await bcrypt.hash(
                new_password,
                12
            );

            await connection.execute(
                `UPDATE users
                 SET password_hash = ?
                 WHERE id = ?`,
                [passwordHash, req.user.id]
            );

            // Invalidate all existing sessions
            await connection.execute(
                'DELETE FROM sessions WHERE user_id = ?',
                [req.user.id]
            );

            await connection.commit();

            res.clearCookie(
                'getjobs_session',
                cookieOptions
            );

            res.json({
                message: 'Password changed. Please log in again.'
            });

        } catch (error) {

            if (connection) {
                await connection.rollback().catch(() => {});
            }

            res.status(500).json({
                message: 'Unable to change password'
            });

        } finally {

            if (connection) {
                connection.release();
            }
        }
    }
);


// Generic error handler
app.use((error, req, res, next) => {
    res.status(error.status === 400 ? 400 : 500).json({
        message: 'Unable to process request'
    });
});

// Start authentication microservice
app.listen(PORT, network.bindHost, () => {
    console.log(`Authentication service running on port ${PORT}`

    );
});
