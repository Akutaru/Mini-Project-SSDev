
require('dotenv').config();

const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const db = require('./db');

const app = express();
const PORT = Number(process.env.AUTH_PORT) || 3001;

const INTERNAL_KEY = process.env.AUTH_INTERNAL_KEY;

if (!INTERNAL_KEY || INTERNAL_KEY.length < 32) {
    throw new Error('AUTH_INTERNAL_KEY is missing or invalid');
}

app.disable('x-powered-by');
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
    secure: false,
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

        await db.execute(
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
app.post('/logout', async (req, res) => {
    try {

        const token = req.cookies.getjobs_session;

        if (typeof token === 'string') {
            await db.execute(
                'DELETE FROM sessions WHERE token_hash = ?',
                [hashToken(token)]
            );
        }

        res.clearCookie('getjobs_session', cookieOptions);

        res.json({
            message: 'Logout successful'
        });

    } catch (error) {

        res.status(500).json({
            message: 'Logout failed'
        });
    }
});

// Generic error handler
app.use((error, req, res, next) => {
    res.status(error.status === 400 ? 400 : 500).json({
        message: 'Unable to process request'
    });
});

// Start authentication microservice
app.listen(PORT, '127.0.0.1', () => {
    console.log(
        `Authentication service running on port ${PORT}`
    );
});
