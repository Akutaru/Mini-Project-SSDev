
const express = require('express');
const path = require('path');

const app = express();
const PORT = 3000;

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

// Start server

app.listen(PORT, '127.0.0.1', () => {

    console.log(
        `GetJOBS is running at http://localhost:${PORT}`
    );

});
