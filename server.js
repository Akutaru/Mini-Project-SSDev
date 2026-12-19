
require('dotenv').config();

const express = require('express');
const path = require('path');
const db = require('./config/db');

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

// Database connection test
app.get('/api/health', async (req, res) => {
    try {
        await db.execute('SELECT 1');

        res.json({
            status: 'ok',
            database: 'connected'
        });

    } catch (error) {

        console.error('Database error:', error.code);

        res.status(503).json({
            message: 'Database unavailable'
        });
    }
});

// Retrieve and search jobs
app.get('/api/jobs', async (req, res) => {
    try {

        const search = req.query.search ?? '';

        // Validate user input
        if (typeof search !== 'string' ||
            search.length > 100) {

            return res.status(400).json({
                message: 'Invalid search keyword'
            });
        }

        const keyword = '%' + search.trim() + '%';

        // Parameterized SQL query
        const [jobs] = await db.execute(
            `SELECT id, title, company,
                    location, salary, type
             FROM jobs
             WHERE title LIKE ?
                OR company LIKE ?
                OR location LIKE ?
             ORDER BY id DESC`,
            [keyword, keyword, keyword]
        );

        res.json(jobs);

    } catch (error) {

        console.error('Job API error:', error.code);

        res.status(500).json({
            message: 'Unable to retrieve jobs'
        });
    }
});

// Start server
app.listen(PORT, '127.0.0.1', () => {

    console.log(
        `GetJOBS is running at http://localhost:${PORT}`
    );

});
