
## Version 1.4.0: Authentication Microservice and Secure Session Management

### Overview

This version introduces an independent authentication
microservice responsible for user registration, login,
logout and session management.

The authentication service communicates with the main
GetJOBS application through an API gateway and uses
a separate MySQL database.

### Implemented Features

- User registration
- User login and logout
- Applicant and employer account roles
- Dedicated authentication microservice
- Separate authentication database
- Password hashing using bcrypt
- Server-side session management
- Session expiration after 30 minutes
- Duplicate email prevention
- Authentication rate limiting
- Dynamic login and logout navigation

### Microservices Architecture

| Component | Port | Responsibility |
|---|---|---|
| Main Application | 3000 | Frontend, job listings and API gateway |
| Authentication Service | 3001 | Registration, login and session management |
| MySQL Server | 3306 | Database storage |

### Database Structure

| Database | Table | Purpose |
|---|---|---|
| getjobs_db | jobs | Stores job listings |
| getjobs_auth_db | users | Stores user accounts and password hashes |
| getjobs_auth_db | sessions | Stores hashed session tokens and expiration dates |

### Technologies Used

- Node.js
- Express.js
- MySQL
- MySQL2
- Dotenv
- Bcrypt
- Cookie Parser
- Express Rate Limit
- Node.js Crypto
- HTML, CSS and JavaScript

### Security Implementations

| Security Control | Implementation |
|---|---|
| Password Protection | Bcrypt hashing with cost factor 12 |
| Password Validation | Minimum 12 characters with uppercase, lowercase, number and symbol |
| SQL Injection Prevention | Parameterized SQL queries |
| Session Security | Randomly generated and hashed session tokens |
| Session Expiration | 30-minute session lifetime |
| Cookie Security | HttpOnly and SameSite Strict attributes |
| Brute Force Protection | Authentication rate limiting |
| Access Control | Server-side validation of registration roles |
| Internal API Security | Internal API key verification |
| CSRF Protection | Origin validation and custom request headers |
| Database Security | Separate database accounts with limited privileges |
| Error Handling | Generic error responses |
| Credential Protection | Environment variables and Git exclusions |

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Register a new account |
| POST | /api/auth/login | Authenticate a user |
| GET | /api/auth/me | Retrieve the authenticated user |
| POST | /api/auth/logout | Invalidate the current session |

### Installation and Configuration

1. Clone the GetJOBS repository.
2. Install dependencies using npm ci.
3. Execute database/schema.sql in MySQL.
4. Execute database/auth-schema.sql in MySQL.
5. Configure the dedicated recruitment and authentication database accounts.
6. Copy .env.example to .env.
7. Configure database credentials and the trusted MySQL public key.
8. Generate and configure your AUTH_INTERNAL_KEY.

Generate an internal API key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Running the Application

Terminal 1 - Authentication Service:

```bash
node services/auth/server.js
```

Terminal 2 - Main Application:

```bash
npm start
```

Open the application at:

http://localhost:3000

### Security Notes

- Never commit the .env file to GitHub.
- Never expose the internal API key to the frontend.
- Passwords and session tokens must not be stored in plaintext.
- The authentication service listens on the local network interface only.
- Normal users cannot register as administrators.
- Use fictional accounts during development and testing.

### Current Limitations

- The application currently uses HTTP for local development.
- HTTPS and Secure cookie attributes will be implemented later.
- Rate limiting currently uses in-memory storage.
- Password modification and advanced role-based access
  control will be implemented in Version 1.5.0.

### Version Status

Authentication microservice implemented.
