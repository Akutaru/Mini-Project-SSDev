require('dotenv').config();

const mysql = require('mysql2/promise');
const fs = require('fs');

const pool = mysql.createPool({

    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),

    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    serverPublicKey: fs.readFileSync(
        process.env.DB_PUBLIC_KEY_PATH,
        'utf8'
    ),

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 20

});

module.exports = pool;