# GetJOBS

**Version 0.9.0 — Secure Recruitment and Job Application System**

GetJOBS is a security-focused recruitment web application that connects
job applicants with employers through a microservice-based architecture.

The application provides job searching, recruitment management,
document submissions, user management, authentication and security
monitoring while implementing secure software development practices.

## Features

### Applicant

- Register and authenticate an account
- Browse and search available job vacancies
- Manage personal profile
- Change account password
- Upload, replace, download and delete resumes
- Apply for job vacancies
- Automatically attach current resumes to applications
- Upload optional PDF cover letters
- Track job application status

### Employer

- Manage employer profile
- Publish job vacancies
- Update and close job vacancies
- View received job applications
- Download submitted resumes and cover letters
- Accept or reject applications
- Manage recruitment activities through the dashboard

### Administrator

- View registered accounts
- Manage applicant and employer roles
- Monitor security-related activities
- View audit logging statistics
- Review successful and failed operations
- Monitor failed login attempts
- Monitor unauthorized access attempts
- Browse paginated audit logs

## Technologies Used

### Frontend

- HTML5
- CSS3
- JavaScript
- Fetch API

### Backend

- Node.js
- Express.js
- REST API
- Microservice Architecture
- dotenv

### Database

- MySQL
- MySQL2
- SQL
- MySQL MEDIUMBLOB

### Security

- Bcrypt
- Cookie Parser
- Express Rate Limit
- Helmet.js
- Node.js Crypto
- Node.js HTTPS
- TLS
- mkcert
- Content Security Policy (CSP)
- Session-based Authentication
- Role-based Access Control (RBAC)

### Development and Testing

- Visual Studio Code
- MySQL Workbench
- Git
- GitHub
- Postman
- npm audit
- curl

### Microservices

| Component | Port | Responsibility |
|-----------|------|----------------|
| API Gateway | 3000 | Frontend hosting, API routing and security middleware |
| Authentication | 3001 | Registration, login, sessions and password management |
| User Management | 3002 | User profile management |
| Recruitment | 3003 | Job vacancies and applications |
| File Upload | 3004 | Resume and document management |
| Audit Logging | 3005 | Security monitoring and audit events |
| MySQL Server | 3306 | Database management |

All microservices are bound to localhost.

Internal service communication is protected using internal
authentication keys.

Browser-to-gateway communication uses HTTPS when enabled.

## Installation and Setup

### 1. Prerequisites

Install the following software:

- Node.js (developed using Node.js 24)
- npm
- MySQL Server 8.4
- MySQL Workbench
- Git
- mkcert

### 2. Clone the Repository

```bash
git clone https://github.com/IkanPausGit/GetJOBS.git
cd GetJOBS
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure MySQL Databases

Start MySQL Server and connect using MySQL Workbench with an
administrative database account.

For a new installation, execute the following SQL files:

```text
database/schema.sql
database/auth-schema.sql
database/user-schema.sql
database/audit-schema.sql
```

These scripts create the required databases and tables.

| Database | Tables | Responsibility |
|----------|--------|----------------|
| getjobs_db | jobs, applications | Recruitment management |
| getjobs_auth_db | users, sessions | Authentication |
| getjobs_user_db | profiles | User profiles |
| getjobs_audit_db | audit_logs | Security monitoring |

Existing installations upgrading from earlier versions may need
to execute the applicable migration scripts.

Do not execute migration scripts if their corresponding columns
and tables already exist.

### 5. Create Database Service Accounts

Create separate MySQL accounts for each database-backed service.

Replace the example password placeholders with unique,
strong local passwords before executing the SQL.

```sql
CREATE USER 'getjobs_app'@'127.0.0.1'
IDENTIFIED BY 'YOUR_RECRUITMENT_DB_PASSWORD';

CREATE USER 'getjobs_auth'@'127.0.0.1'
IDENTIFIED BY 'YOUR_AUTH_DB_PASSWORD';

CREATE USER 'getjobs_user'@'127.0.0.1'
IDENTIFIED BY 'YOUR_USER_DB_PASSWORD';

CREATE USER 'getjobs_audit'@'127.0.0.1'
IDENTIFIED BY 'YOUR_AUDIT_DB_PASSWORD';
```

Assign the required database permissions:

```sql
GRANT SELECT, INSERT, UPDATE
ON getjobs_db.jobs
TO 'getjobs_app'@'127.0.0.1';

GRANT SELECT, INSERT, UPDATE
ON getjobs_db.applications
TO 'getjobs_app'@'127.0.0.1';

GRANT SELECT, INSERT
ON getjobs_auth_db.users
TO 'getjobs_auth'@'127.0.0.1';

GRANT UPDATE (password_hash, role)
ON getjobs_auth_db.users
TO 'getjobs_auth'@'127.0.0.1';

GRANT SELECT, INSERT, DELETE
ON getjobs_auth_db.sessions
TO 'getjobs_auth'@'127.0.0.1';

GRANT SELECT, INSERT, UPDATE
ON getjobs_user_db.profiles
TO 'getjobs_user'@'127.0.0.1';

GRANT SELECT, INSERT
ON getjobs_audit_db.audit_logs
TO 'getjobs_audit'@'127.0.0.1';
```

The application uses restricted database service accounts
instead of the MySQL root account.

### 6. Configure MySQL Public Key

Obtain the trusted MySQL server RSA public key from your local
MySQL Server installation.

The default MySQL Server 8.4 data directory on Windows is
commonly located at:

```text
C:\ProgramData\MySQL\MySQL Server 8.4\Data\
```

Copy `public_key.pem` into the GetJOBS configuration directory
and rename it to:

```text
config/mysql-public-key.pem
```

Administrator permissions may be required to copy the file.

Only copy the public key. Do not copy the MySQL private key.

### 7. Configure Environment Variables

Create the `.env` configuration file:

```powershell
Copy-Item .env.example .env
```

Configure the following environment variables:

```env
# API Gateway
PORT=3000

# HTTPS Configuration
HTTPS_ENABLED=true
HTTPS_KEY_PATH=./certs/localhost-key.pem
HTTPS_CERT_PATH=./certs/localhost.pem

# Recruitment Database
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=getjobs_app
DB_PASSWORD=
DB_NAME=getjobs_db
DB_PUBLIC_KEY_PATH=./config/mysql-public-key.pem

# Authentication Microservice
AUTH_PORT=3001
AUTH_DB_USER=getjobs_auth
AUTH_DB_PASSWORD=
AUTH_DB_NAME=getjobs_auth_db
AUTH_INTERNAL_KEY=

# User Management Microservice
USER_PORT=3002
USER_DB_USER=getjobs_user
USER_DB_PASSWORD=
USER_DB_NAME=getjobs_user_db
USER_INTERNAL_KEY=

# Recruitment Microservice
RECRUITMENT_PORT=3003
RECRUITMENT_INTERNAL_KEY=

# File Upload Microservice
FILE_PORT=3004
FILE_INTERNAL_KEY=

# Audit Logging Microservice
AUDIT_PORT=3005
AUDIT_DB_USER=getjobs_audit
AUDIT_DB_PASSWORD=
AUDIT_DB_NAME=getjobs_audit_db
AUDIT_INTERNAL_KEY=
```

Enter the database passwords configured during MySQL account creation.

Generate internal service authentication keys using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate a different key for every `INTERNAL_KEY` variable.

The `.env` file contains sensitive credentials and must not
be committed to GitHub.

### 8. Configure HTTPS

Install mkcert on Windows:

```powershell
winget install --id FiloSottile.mkcert -e
```

Restart the terminal after installation.

Install the local development certificate authority:

```powershell
mkcert -install
```

Create the certificate directory:

```powershell
New-Item -ItemType Directory -Force certs
```

Generate locally trusted certificates:

```powershell
mkcert -key-file certs/localhost-key.pem -cert-file certs/localhost.pem localhost 127.0.0.1
```

The generated files are:

```text
certs/localhost.pem
certs/localhost-key.pem
```

The certificates directory is excluded from Git version control.

Each developer must generate their own development certificates.

HTTPS can be disabled for local development by setting:

```env
HTTPS_ENABLED=false
```

HTTP mode should not be used for public production deployment.

## Running the Application

Ensure MySQL Server is running.

Open six separate terminals inside the GetJOBS project directory.

### Terminal 1 — API Gateway

```bash
npm start
```

### Terminal 2 — Authentication Microservice

```bash
npm run start:auth
```

### Terminal 3 — User Management Microservice

```bash
npm run start:users
```

### Terminal 4 — Recruitment Microservice

```bash
npm run start:recruitment
```

### Terminal 5 — File Upload Microservice

```bash
npm run start:files
```

### Terminal 6 — Audit Logging Microservice

```bash
npm run start:audit
```

Once all services are running, access the application at:

https://localhost:3000

If HTTPS is disabled, use:

http://localhost:3000

## User Roles

| Role | Permissions |
|------|-------------|
| Applicant | Search jobs, manage resumes, submit applications and track status |
| Employer | Publish jobs, review applications and manage recruitment |
| Administrator | Manage account roles and monitor security events |

Newly registered users are assigned the applicant role by default.

### Create an Administrator Account

Register a normal account through the application.

Using an administrative MySQL account, execute:

```sql
USE getjobs_auth_db;

UPDATE users
SET role = 'admin'
WHERE email = 'your-admin-email@example.com';
```

Replace the email address with your registered account email.

Invalidate the account's existing sessions:

```sql
DELETE s
FROM sessions s
JOIN users u ON s.user_id = u.id
WHERE u.email = 'your-admin-email@example.com';
```

Log in again to access the administrator dashboard.

Administrators can assign the employer role to registered accounts.

## REST API Endpoints

### System Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Check application and database connectivity |

### Authentication Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register an account |
| POST | /api/auth/login | Authenticate a user |
| POST | /api/auth/logout | Terminate the current session |
| GET | /api/auth/me | Retrieve authenticated user |
| POST | /api/auth/password | Change account password |
| GET | /api/auth/accounts | Retrieve registered accounts |
| POST | /api/auth/role | Update user role |

### User Management Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/users/profile | Retrieve user profile |
| POST | /api/users/profile | Update user profile |

### Recruitment Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/jobs | Retrieve available jobs |
| POST | /api/jobs | Publish a job vacancy |
| GET | /api/jobs/mine | Retrieve employer-owned vacancies |
| PUT | /api/jobs/:id | Update a job vacancy |
| DELETE | /api/jobs/:id | Close a job vacancy |
| POST | /api/jobs/:id/apply | Submit a job application |
| GET | /api/applications/me | Retrieve applicant applications |
| GET | /api/jobs/:id/applications | Retrieve received applications |
| PATCH | /api/applications/:id/status | Update application status |
| GET | /api/applications/:id/documents/resume | Download submitted resume |
| GET | /api/applications/:id/documents/cover-letter | Download submitted cover letter |

### File Upload Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/files/resume | Retrieve resume information |
| POST | /api/files/resume | Upload or replace resume |
| GET | /api/files/resume/download | Download resume |
| DELETE | /api/files/resume | Delete resume |

### Audit Logging Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/audit/events | Retrieve recent audit events |
| GET | /api/audit/summary | Retrieve security statistics |

Protected endpoints require authentication and appropriate
role-based permissions.

State-changing requests require the custom request header:

```http
X-GetJOBS-Request: 1
```

## Document Management

Applicants can upload PDF resumes and optionally attach PDF
cover letters when applying for jobs.

### Document Requirements

- PDF file format
- Maximum file size of 5 MB per document
- Server-side file signature validation
- Authenticated access
- File ownership verification

Current applicant resumes are stored in:

```text
data/resumes/
```

This directory is automatically created and excluded from Git
version control.

Submitted application documents are stored independently in
the recruitment database.

| Column | Data Type | Description |
|--------|-----------|-------------|
| resume_pdf | MEDIUMBLOB | Original submitted resume |
| cover_letter_pdf | MEDIUMBLOB | Optional submitted cover letter |

Replacing or deleting a current resume does not affect
documents attached to previous applications.

Employers can only download application documents submitted
for their own job vacancies.

## Security Monitoring

The Audit Logging Microservice records security-related
activities across the application.

### Monitored Activities

- User registration
- Login and logout
- Password changes
- Account role updates
- Profile updates
- Job vacancy creation, modification and closure
- Job application submission
- Application status updates
- Resume upload and deletion
- Document downloads
- Unauthorized access attempts
- Selected API failures
- Rate limit violations

### Audit Log Information

| Field | Description |
|-------|-------------|
| service | Microservice responsible for the event |
| action | Recorded operation |
| actor_id | User responsible for the operation, if known |
| target_id | Affected resource identifier, if applicable |
| status_code | HTTP response status |
| created_at | Event timestamp |

The administrator dashboard displays security statistics,
user names where available and paginated audit records.

The audit database account is restricted to reading and
inserting audit records.

## Security Features

### Authentication and Session Management

- Bcrypt password hashing
- Password strength validation
- Secure random session token generation
- Hashed session token storage
- Session expiration
- Session invalidation after password changes
- HttpOnly cookies
- Secure cookies when HTTPS is enabled
- SameSite Strict cookies

### Access Control

- Role-based access control
- Server-side authorization
- User ownership verification
- Employer job ownership verification
- Application document access restrictions
- IDOR prevention controls
- Internal microservice authentication
- Restricted database permissions

### Input and File Validation

- Server-side input validation
- Parameterized SQL queries
- Request body size restrictions
- PDF file signature validation
- File size restrictions
- Server-controlled filenames
- Private file storage

### Network and Browser Security

- HTTPS and TLS encryption
- Helmet.js security middleware
- Content Security Policy
- Centralized CSRF origin validation
- Request rate limiting
- Sensitive API response cache prevention
- Clickjacking protection
- MIME-type sniffing protection
- Server identification header removal

### HTTP Security Headers

| Header | Configuration |
|--------|---------------|
| Content-Security-Policy | Restricts permitted resources |
| X-Frame-Options | DENY |
| X-Content-Type-Options | nosniff |
| Referrer-Policy | no-referrer |
| Cross-Origin-Opener-Policy | same-origin |
| Cross-Origin-Resource-Policy | same-origin |
| Cache-Control | no-store for API responses |
| X-Powered-By | Disabled |

## Security Testing

### Dependency Vulnerability Scanning

```bash
npm audit
```

### Check Outdated Dependencies

```bash
npm outdated
```

### Verify HTTPS and Security Headers

```powershell
curl.exe --ssl-revoke-best-effort -I https://localhost:3000/
```

### Verify Database Connectivity

```powershell
curl.exe --ssl-revoke-best-effort https://localhost:3000/api/health
```

### Verify Cache Prevention

```powershell
curl.exe --ssl-revoke-best-effort -s -D - -o NUL https://localhost:3000/api/jobs
```

Expected API response header:

```text
Cache-Control: no-store
```

The `--ssl-revoke-best-effort` option accommodates unavailable
certificate revocation information for local development
certificates when using Windows Schannel.

### Security Testing Scope

- Authentication testing
- Authorization testing
- SQL injection testing
- Cross-Site Scripting testing
- CSRF protection testing
- Session management testing
- File upload validation testing
- IDOR testing
- Rate limiting testing
- Security header inspection
- Dependency vulnerability scanning

Comprehensive security testing and vulnerability remediation
are planned for Version 0.9.1.

## Security Standards

GetJOBS is developed with reference to:

- OWASP Top 10:2025
- OWASP Application Security Verification Standard (ASVS) 5.0.0
- Secure Software Development principles
- Principle of Least Privilege
- Defense in Depth

Full standards compliance has not yet been independently verified.

## Development History

| Version | Description |
|---------|-------------|
| 0.1.0 | Project initialization and Express server |
| 0.2.0 | Homepage design and frontend development |
| 0.3.0 | MySQL integration and secure job listing API |
| 0.4.0 | Authentication and secure session management |
| 0.5.0 | User management and role-based access control |
| 0.6.0 | Recruitment and job application microservice |
| 0.6.1 | Dashboard sidebar and navigation improvements |
| 0.7.0 | Secure file upload microservice |
| 0.7.1 | Application document attachments and secure recruiter access |
| 0.8.0 | Audit logging and security monitoring dashboard |
| 0.9.0 | Application security hardening and HTTPS implementation |

## Development Roadmap

- [x] Frontend application
- [x] MySQL database integration
- [x] Authentication microservice
- [x] User management microservice
- [x] Recruitment microservice
- [x] Secure file upload microservice
- [x] Application document attachments
- [x] Audit logging microservice
- [x] Security monitoring dashboard
- [x] HTTPS implementation
- [x] Security headers and cache prevention
- [ ] Comprehensive security scanning
- [ ] Penetration testing
- [ ] Vulnerability remediation
- [ ] Final security assessment
- [ ] Version 1.0.0 release

## Known Limitations

- HTTPS certificates are intended for local development.
- Internal microservice communication uses localhost HTTP.
- Full MySQL transport encryption is not implemented.
- HTTP Strict Transport Security (HSTS) is disabled for local
  development.
- Uploaded PDF files are validated using basic file signatures
  but are not scanned for malware.
- Audit logging uses best-effort event delivery.
- Comprehensive penetration testing is not yet completed.
- Production deployment requires additional security configuration.

## Git Version Control

Sensitive files and directories are excluded from Git version
control, including:

```text
.env
node_modules/
certs/
data/
config/mysql-public-key.pem
```

Never commit database passwords, internal service keys,
private certificates, uploaded documents or sensitive
database backups to GitHub.

## Academic Project

**University:** Universiti Kuala Lumpur (UniKL)

**Course:** IKB21503 — Secure Software Development

**Project:** GetJOBS — Secure Recruitment and Job Application System

This project is developed for academic and educational purposes,
with an emphasis on microservice architecture, secure application
development and security testing.

## License

ISC License, as specified in `package.json`.