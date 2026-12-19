
## Version 1.3.1: MySQL Database Integration

### Implemented Features
- MySQL database creation and configuration
- Job listings table with sample records
- Node.js and MySQL database connection
- REST API for retrieving job listings
- Database-driven job search
- Dynamic frontend integration
- Database connection health check

### Technologies Used
- Node.js
- Express.js
- MySQL
- MySQL2
- Dotenv
- HTML, CSS and JavaScript

### Security Implementations

| Security Control | Implementation |
|---|---|
| SQL Injection Prevention | Parameterized queries using mysql2 execute() |
| Input Validation | Server-side search keyword validation |
| Credential Protection | Environment variables stored in .env |
| Least Privilege | Dedicated MySQL account with SELECT permission |
| Secure Authentication | Trusted MySQL RSA public key |
| Error Handling | Generic error responses without stack traces |
| Configuration Security | Sensitive and machine-specific files excluded using .gitignore |

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | / | GetJOBS homepage |
| GET | /api/health | Check database connectivity |
| GET | /api/jobs | Retrieve all job listings |
| GET | /api/jobs?search=software | Search job listings |

### Installation and Setup

1. Clone the repository.
   git clone https://github.com/IkanPausGit/GetJOBS.git

2. Navigate to the project directory.
   cd GetJOBS

3. Install dependencies.
   npm ci

4. Install MySQL Server.

5. Execute database/schema.sql using your MySQL SQL editor.

6. Create a dedicated MySQL account with SELECT permission
   on getjobs_db.jobs.

7. Copy .env.example to .env and configure your own
   database credentials.

8. Copy your trusted MySQL public_key.pem into the config
   folder as mysql-public-key.pem.

9. Configure DB_PUBLIC_KEY_PATH in your .env file.

10. Start the application.
    npm start

11. Open http://localhost:3000 in your browser.

### Security Notes
- Never commit the .env file to GitHub.
- Never share database passwords.
- Never copy the MySQL private key.
- Each developer must configure their own database.
- RSA authentication protects password exchange but does
  not encrypt the entire database connection.
- This version is intended for local development.

### Phase 3 Status
Completed.
