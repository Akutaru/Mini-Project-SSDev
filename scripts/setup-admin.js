require('dotenv').config();

const readline = require('node:readline/promises');
const db = require('../services/auth/db');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function setupAdmin() {

    let connection;

    try {

        console.log('\nGetJOBS Administrator Setup\n');

        const email = (
            await rl.question('Enter registered account email: ')
        ).trim().toLowerCase();

        const [users] = await db.execute(
            `SELECT id, full_name, email, role
             FROM users
             WHERE email = ?`,
            [email]
        );

        if (!users.length) {

            console.log(
                'Account not found. Please register an account first.'
            );

            return;

        }

        const user = users[0];

        if (user.role === 'admin') {

            console.log('This account is already an administrator.');

            return;

        }

        console.log('\nAccount found:');
        console.log('Name:', user.full_name);
        console.log('Email:', user.email);
        console.log('Current role:', user.role);

        const confirmation = await rl.question(
            '\nPromote this account to administrator? (yes/no): '
        );

        if (confirmation.trim().toLowerCase() !== 'yes') {

            console.log('Administrator setup cancelled.');

            return;

        }

        connection = await db.getConnection();

        await connection.beginTransaction();

        await connection.execute(
            `UPDATE users
             SET role = 'admin'
             WHERE id = ?`,
            [user.id]
        );

        // Invalidate existing sessions

        await connection.execute(
            'DELETE FROM sessions WHERE user_id = ?',
            [user.id]
        );

        await connection.commit();

        console.log('\nAdministrator setup successful!');
        console.log('Please log in again to access the admin dashboard.');

    } catch (error) {

        if (connection) {
            await connection.rollback().catch(() => {});
        }

        console.error(
            'Administrator setup failed:',
            error.code || error.name
        );

        process.exitCode = 1;

    } finally {

        if (connection) {
            connection.release();
        }

        rl.close();

        await db.end();

    }

}

setupAdmin();