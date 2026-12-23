
require('dotenv').config();

const network = require('../../config/network');
const express = require('express');
const db = require('./db');
const { auditTrail } = require('../../config/audit');

const app = express();
const PORT = Number(process.env.USER_PORT) || 3002;

const INTERNAL_KEY = process.env.USER_INTERNAL_KEY;

if (!INTERNAL_KEY || INTERNAL_KEY.length < 32) {
    throw new Error('USER_INTERNAL_KEY is invalid');
}

app.disable('x-powered-by');
app.use(auditTrail('users'));
app.use(express.json({ limit: '16kb' }));

// Internal API protection
app.use((req, res, next) => {

    if (req.get('x-internal-key') !== INTERNAL_KEY) {
        return res.status(403).json({
            message: 'Access denied'
        });
    }

    res.set('Cache-Control', 'no-store');

    next();
});

// Verify user session through authentication service
async function requireAuth(req, res, next) {

    try {

        const response = await fetch(
            `${network.auth}/me`,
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

        next();

    } catch (error) {

        res.status(503).json({
            message: 'Authentication service unavailable'
        });
    }
}

// Retrieve own profile
app.get('/profile', requireAuth, async (req, res) => {

    try {

        const [profiles] = await db.execute(
            `SELECT phone, bio
             FROM profiles
             WHERE user_id = ?`,
            [req.user.id]
        );

        const profile = profiles[0] || {
            phone: '',
            bio: ''
        };

        res.json({
            id: req.user.id,
            full_name: req.user.full_name,
            email: req.user.email,
            role: req.user.role,
            phone: profile.phone,
            bio: profile.bio
        });

    } catch (error) {

        res.status(500).json({
            message: 'Unable to retrieve profile'
        });
    }
});

// Update own profile
app.post('/profile', requireAuth, async (req, res) => {

    try {

        const { phone, bio } = req.body || {};

        if (
            typeof phone !== 'string' ||
            phone.length > 20 ||
            !/^[0-9+() -]*$/.test(phone) ||
            typeof bio !== 'string' ||
            bio.length > 500
        ) {

            return res.status(400).json({
                message: 'Invalid profile information'
            });
        }

        await db.execute(
            `INSERT INTO profiles (user_id, phone, bio)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE
             phone = ?, bio = ?`,
            [
                req.user.id,
                phone.trim(),
                bio.trim(),
                phone.trim(),
                bio.trim()
            ]
        );

        res.json({
            message: 'Profile updated successfully'
        });

    } catch (error) {

        res.status(500).json({
            message: 'Unable to update profile'
        });
    }
});

// Error handling
app.use((error, req, res, next) => {

    res.status(error.status === 400 ? 400 : 500).json({
        message: 'Unable to process request'
    });

});

app.listen(PORT, network.bindHost, () => {

    console.log(
        `User Management Service running on port ${PORT}`
    );

});
