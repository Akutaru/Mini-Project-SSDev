# GetJOBS

**Version 0.9.1 — Secure Recruitment and Job Application System**

GetJOBS is a security-focused recruitment web application that connects
job applicants with employers through a containerized microservice
architecture.

The application incorporates secure software development principles,
authentication, access control, document management, recruitment
management and security monitoring.

## Features

### Applicant

- Account registration and authentication
- Job searching and browsing
- Personal profile management
- Password management
- PDF resume upload, replacement and deletion
- Job application submission
- Automatic resume attachment
- Optional PDF cover letter attachment
- Application status tracking

### Employer

- Publish, update and close job vacancies
- Manage recruitment activities
- View received applications
- View applicant names
- Download submitted resumes and cover letters
- Accept or reject applications

### Administrator

- Registered account management
- User role management
- Security monitoring dashboard
- Audit logging and activity monitoring
- Failed login monitoring
- Unauthorized access monitoring
- Paginated audit logs
- Terminal-based administrator provisioning

## Technologies Used

| Category | Technologies |
|----------|--------------|
| Frontend | HTML5, CSS3, JavaScript, Fetch API |
| Backend | Node.js, Express.js |
| Architecture | Microservices Architecture, REST API, API Gateway |
| Database | MySQL 8.4, MySQL2, MEDIUMBLOB |
| Authentication | Bcrypt, Cookie Parser, Node.js Crypto |
| Security | Helmet.js, Express Rate Limit, HTTPS, TLS, CSP |
| Containerization | Docker, Docker Compose |
| Configuration | dotenv |
| Development | Visual Studio Code, Git, GitHub |
| API Testing | Postman, curl |
| Dependency Scanning | npm audit |
| Planned Security Scanning | OWASP ZAP |


## Microservice Architecture

| Component | Port | Responsibility |
|-----------|------|----------------|
| API Gateway | 3000 | Frontend hosting, routing and security middleware |
| Authentication | 3001 | Authentication, sessions and password management |
| User Management | 3002 | User profile management |
| Recruitment | 3003 | Job vacancies and applications |
| File Upload | 3004 | Resume and document management |
| Audit Logging | 3005 | Security monitoring and audit events |
| MySQL Server | 3306 | Database management |

Only the API Gateway port is published to the host computer.

Internal services communicate through the Docker network
using configurable hostnames and internal authentication keys.

## Installation Using Docker

GetJOBS uses Docker Compose to automate application deployment,
dependency installation, database initialization and microservice
configuration.

There is no requirement to manually install Node.js, npm,
MySQL Server or MySQL Workbench on the host computer.

### 1. Software Requirements

Install the following:

- Docker Desktop
- Docker Compose (included with Docker Desktop)
- Git
- mkcert
- WSL2 for Windows Docker Desktop installations

Download Docker Desktop:

https://www.docker.com/products/docker-desktop/

Verify Docker installation:

```powershell
docker --version
docker compose version
docker run --rm hello-world
```

Ensure Docker Desktop is running before continuing.

### 2. Clone the Repository

```bash
git clone https://github.com/IkanPausGit/GetJOBS.git
cd GetJOBS
```

### 3. Configure Environment Variables

Create the Docker environment file:

```powershell
Copy-Item .env.docker.example .env.docker
```

Generate secure credentials using Docker:

```powershell
docker run --rm node:24-bookworm-slim node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate a different 64-character hexadecimal value for every
password and internal authentication key.

Configure `.env.docker`:

```env
# MySQL Configuration

MYSQL_ROOT_PASSWORD=

DB_HOST=mysql
DB_PORT=3306

# Recruitment Database

DB_USER=getjobs_app
DB_PASSWORD=
DB_NAME=getjobs_db

# Authentication Database

AUTH_DB_USER=getjobs_auth
AUTH_DB_PASSWORD=
AUTH_DB_NAME=getjobs_auth_db

# User Management Database

USER_DB_USER=getjobs_user
USER_DB_PASSWORD=
USER_DB_NAME=getjobs_user_db

# Audit Logging Database

AUDIT_DB_USER=getjobs_audit
AUDIT_DB_PASSWORD=
AUDIT_DB_NAME=getjobs_audit_db

# Internal Service Authentication

AUTH_INTERNAL_KEY=
USER_INTERNAL_KEY=
RECRUITMENT_INTERNAL_KEY=
FILE_INTERNAL_KEY=
AUDIT_INTERNAL_KEY=

# HTTPS Configuration

HTTPS_ENABLED=true
HTTPS_KEY_PATH=/app/certs/localhost-key.pem
HTTPS_CERT_PATH=/app/certs/localhost.pem

# MySQL Public Key Configuration

DB_PUBLIC_KEY_PATH=/mysql-public/mysql-public-key.pem
```

All passwords and internal authentication keys must be
configured before starting the application.

The database initialization script requires 64-character
hexadecimal database passwords.

Never upload `.env.docker` to GitHub.

### 4. Configure HTTPS Certificates

Install mkcert on Windows:

```powershell
winget install --id FiloSottile.mkcert -e
```

Restart the terminal after installation.

Install the local certificate authority:

```powershell
mkcert -install
```

Create the certificate directory:

```powershell
New-Item -ItemType Directory -Force certs
```

Generate the HTTPS certificates:

```powershell
mkcert -key-file certs/localhost-key.pem -cert-file certs/localhost.pem localhost 127.0.0.1
```

The generated files are:

```text
certs/localhost.pem
certs/localhost-key.pem
```

Each developer must generate their own local certificates.

Certificate files and private keys are excluded from
Git version control.

### 5. Validate Docker Compose Configuration

```bash
docker compose --env-file .env.docker config -q
```

### 6. Build and Start GetJOBS

```bash
docker compose --env-file .env.docker up -d --build
```

Docker Compose automatically:

- Downloads the required Docker images
- Builds the GetJOBS application image
- Installs locked npm dependencies
- Creates the Docker network
- Initializes MySQL databases
- Creates restricted database service accounts
- Prepares the MySQL RSA public key
- Creates persistent storage volumes
- Mounts HTTPS certificates
- Starts the API Gateway and all five microservices

Database initialization occurs when a new MySQL data volume
is created.

### 7. Verify Container Status

```bash
docker compose --env-file .env.docker ps -a
```

Expected containers:

| Container | Expected Status |
|-----------|-----------------|
| getjobs-gateway-1 | Running |
| getjobs-auth-1 | Running |
| getjobs-users-1 | Running |
| getjobs-recruitment-1 | Running |
| getjobs-files-1 | Running |
| getjobs-audit-1 | Running |
| getjobs-mysql-1 | Running / Healthy |
| getjobs-mysql-key-1 | Exited (0) |

The MySQL public key initialization container exits after
successfully preparing the public key.

### 8. Access the Application

Open:

https://localhost:3000

No sample job vacancies or default administrator accounts
are automatically created.

Employers must publish their own vacancies.

## Administrator Setup

Administrator accounts are provisioned through a terminal-based
utility rather than public registration.

### 1. Register an Account

Open:

https://localhost:3000/register.html

Register an account using your preferred administrator email
address and a strong password.

### 2. Run Administrator Setup

```bash
docker compose --env-file .env.docker exec auth npm run setup:admin
```

### 3. Enter the Registered Email Address

Example:

```text
GetJOBS Administrator Setup

Enter registered account email: admin@example.com

Account found:
Name: GetJOBS Administrator
Email: admin@example.com
Current role: applicant

Promote this account to administrator? (yes/no): yes

Administrator setup successful!
Please log in again to access the admin dashboard.
```

### 4. Log In Again

The administrator dashboard provides:

- User Management
- Account Role Management
- Security Monitoring
- Audit Logs

### Administrator Provisioning Security

- No hardcoded administrator credentials
- No public administrator creation endpoint
- Terminal-based administrator provisioning
- Explicit role promotion confirmation
- Parameterized SQL queries
- Transaction-based role promotion
- Existing session invalidation after promotion

Only trusted system operators should execute the setup command.

## User Roles

| Role | Permissions |
|------|-------------|
| Applicant | Browse jobs, manage resumes and submit applications |
| Employer | Publish vacancies and manage received applications |
| Administrator | Manage account roles and monitor security events |

## Docker Management Commands

### Start GetJOBS

```bash
docker compose --env-file .env.docker up -d
```

### Stop GetJOBS

```bash
docker compose --env-file .env.docker down
```

### Restart Containers

```bash
docker compose --env-file .env.docker restart
```

### Rebuild After Source Code Changes

```bash
docker compose --env-file .env.docker up -d --build
```

### View Container Status

```bash
docker compose --env-file .env.docker ps -a
```

### View Live Logs

```bash
docker compose --env-file .env.docker logs -f
```

### Access Docker MySQL

```bash
docker compose --env-file .env.docker exec mysql mysql -u root -p
```

Enter the root password configured in `.env.docker`.

## Persistent Storage

Docker named volumes preserve application data independently
of container lifecycles.

| Volume | Responsibility |
|--------|----------------|
| mysql_data | MySQL database records |
| mysql_public | Trusted MySQL RSA public key |
| resume_data | Current applicant resume files |

Application data remains available after containers are
stopped, restarted or recreated, provided the volumes
are retained.

Do not execute `docker compose down -v` unless you
intentionally want to delete the stored application data.

## Database Architecture

| Database | Tables | Responsibility |
|----------|--------|----------------|
| getjobs_db | jobs, applications | Recruitment management |
| getjobs_auth_db | users, sessions | Authentication and sessions |
| getjobs_user_db | profiles | User profile management |
| getjobs_audit_db | audit_logs | Security monitoring |

Database schemas and service accounts are automatically
initialized through Docker entrypoint scripts.

Each database-backed microservice operates using a
restricted database service account.

The application does not use MySQL root credentials for
normal operations.

## REST API Endpoints

### System

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Check recruitment database connectivity |

### Authentication Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register account |
| POST | /api/auth/login | Authenticate user |
| POST | /api/auth/logout | Terminate session |
| GET | /api/auth/me | Retrieve authenticated user |
| POST | /api/auth/password | Change password |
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
| GET | /api/jobs | Retrieve available vacancies |
| POST | /api/jobs | Publish vacancy |
| GET | /api/jobs/mine | Retrieve employer vacancies |
| PUT | /api/jobs/:id | Update vacancy |
| DELETE | /api/jobs/:id | Close vacancy |
| POST | /api/jobs/:id/apply | Submit application |
| GET | /api/applications/me | Retrieve applicant applications |
| GET | /api/jobs/:id/applications | Retrieve received applications |
| PATCH | /api/applications/:id/status | Update application status |
| GET | /api/applications/:id/documents/resume | Download submitted resume |
| GET | /api/applications/:id/documents/cover-letter | Download cover letter |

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
| GET | /api/audit/events | Retrieve audit events |
| GET | /api/audit/summary | Retrieve security statistics |

Protected API endpoints require authenticated sessions
and appropriate role-based permissions.

State-changing requests require the following header:

```http
X-GetJOBS-Request: 1
```

## Document Management

GetJOBS supports applicant resumes and optional cover letters.

### Document Requirements

- PDF file format
- Maximum file size of 5 MB per document
- Server-side file signature validation
- File ownership verification
- Authenticated document downloads

Current applicant resumes are stored in the persistent
`resume_data` Docker volume.

Submitted application documents are stored independently
in the recruitment database using MySQL MEDIUMBLOB.

| Column | Data Type | Description |
|--------|-----------|-------------|
| resume_pdf | MEDIUMBLOB | Original submitted resume |
| cover_letter_pdf | MEDIUMBLOB | Optional submitted cover letter |

Replacing or deleting a current resume does not affect
previously submitted application documents.

Employers can only download documents submitted for
their own job vacancies.

## Security Features

### Authentication and Session Management

- Bcrypt password hashing
- Password strength validation
- Secure random session token generation
- Hashed session token storage
- Session expiration and invalidation
- HttpOnly session cookies
- Secure cookies when HTTPS is enabled
- SameSite Strict cookies
- Authentication rate limiting

### Authorization and Access Control

- Role-based access control (RBAC)
- Server-side authorization
- User ownership verification
- Employer job ownership verification
- Restricted document downloads
- IDOR prevention controls
- Internal service authentication
- Restricted MySQL database permissions

### Input and File Validation

- Parameterized SQL queries
- Server-side input validation
- Request body size restrictions
- PDF file signature validation
- Maximum document size restrictions
- Server-controlled filenames
- Private file storage

### Network and Web Security

- HTTPS using TLS
- Helmet.js security middleware
- Content Security Policy
- Centralized CSRF origin validation
- Sensitive API response cache prevention
- Clickjacking protection
- MIME-type sniffing protection
- Referrer information protection

### Container Security

- Non-root Node.js application execution
- Separate application and database containers
- Private Docker network
- Restricted host port exposure
- No-new-privileges container configuration
- Read-only HTTPS certificate mounts
- Read-only MySQL public key mounts
- Persistent storage isolation
- Sensitive Docker build context exclusions
- Separate Docker environment variables

### HTTP Security Headers

| Header | Configuration |
|--------|---------------|
| Content-Security-Policy | Restricted resource policy |
| X-Frame-Options | DENY |
| X-Content-Type-Options | nosniff |
| Referrer-Policy | no-referrer |
| Cross-Origin-Opener-Policy | same-origin |
| Cross-Origin-Resource-Policy | same-origin |
| Cache-Control | no-store for API responses |
| X-Powered-By | Disabled |

## Audit Logging and Security Monitoring

The audit microservice records supported security-related
application activities.

### Monitored Activities

- User registration
- Login and logout
- Failed login attempts
- Password changes
- Account role updates
- Unauthorized access attempts
- Profile modifications
- Job vacancy operations
- Job application submissions
- Application status changes
- Resume uploads and deletions
- Document downloads
- Rate limit violations
- Selected API failures

The administrator dashboard displays security statistics
and paginated recent audit events.

## Security Testing

### Dependency Vulnerability Scanning

```bash
docker compose --env-file .env.docker exec gateway npm audit
```

### Database Connectivity

```powershell
curl.exe --ssl-revoke-best-effort https://localhost:3000/api/health
```

### HTTPS and Security Headers

```powershell
curl.exe --ssl-revoke-best-effort -I https://localhost:3000/
```

### API Cache Prevention

```powershell
curl.exe --ssl-revoke-best-effort -s -D - -o NUL https://localhost:3000/api/jobs
```

Expected response header:

```text
Cache-Control: no-store
```

The `--ssl-revoke-best-effort` option is intended for
local development certificate testing on Windows Schannel.

### Planned Security Testing

- OWASP ZAP passive scanning
- OWASP ZAP active scanning
- REST API security testing using Postman
- Authentication and authorization testing
- SQL injection testing
- Cross-Site Scripting testing
- CSRF testing
- IDOR testing
- File upload security testing
- Rate limiting testing
- Vulnerability remediation
- Security regression testing

## Security Standards

GetJOBS is developed with reference to:

- OWASP Top 10:2025
- OWASP ASVS 5.0.0
- Secure Software Development principles
- Principle of Least Privilege
- Defense in Depth

Full security standards compliance has not yet been verified.

## Development History

| Version | Description |
|---------|-------------|
| 0.1.0 | Project initialization and GitHub setup |
| 0.2.0 | Homepage and frontend development |
| 0.3.0 | MySQL integration and secure job listing API |
| 0.4.0 | Authentication and secure session management |
| 0.5.0 | User management and role-based access control |
| 0.6.0 | Recruitment and job application microservice |
| 0.6.1 | Dashboard sidebar and navigation improvements |
| 0.7.0 | Secure file upload microservice |
| 0.7.1 | Application document attachments and secure recruiter access |
| 0.8.0 | Audit logging and security monitoring dashboard |
| 0.9.0 | Security hardening, HTTPS and dashboard improvements |
| 0.9.1 | Docker containerization and automated setup |

## Development Roadmap

- [x] Frontend development
- [x] Database integration
- [x] Authentication microservice
- [x] User management microservice
- [x] Recruitment microservice
- [x] Secure file upload microservice
- [x] Audit logging microservice
- [x] Security monitoring dashboard
- [x] HTTPS implementation
- [x] Application security hardening
- [x] Docker containerization
- [x] Automated database initialization
- [x] Persistent Docker storage
- [x] Administrator provisioning utility
- [ ] Version 0.9.2 — Security scanning and penetration testing
- [ ] Version 0.9.3 — Vulnerability remediation
- [ ] Version 1.0.0 — Final application release

## Known Limitations

- HTTPS certificates are intended for local development.
- Internal microservice communication uses HTTP.
- Full MySQL transport encryption is not implemented.
- HSTS is disabled for local development.
- Uploaded PDF files are not scanned for malware.
- Terminal-based administrator provisioning is not currently
  recorded by the HTTP audit middleware.
- Administrator multi-factor authentication is not implemented.
- Audit logging uses best-effort event delivery.
- Full penetration testing has not yet been completed.
- Production deployment requires additional security configuration.

## Sensitive Files

The following files and directories must not be committed
to GitHub:

```text
.env
.env.docker
node_modules/
certs/
data/
config/mysql-public-key.pem
```

Environment configuration templates are provided without
sensitive credentials:

```text
.env.example
.env.docker.example
```

Never publish database passwords, private keys,
internal service credentials or private applicant documents.

## Academic Project

**University:** Universiti Kuala Lumpur (UniKL)

**Course:** IKB21503 — Secure Software Development

**Project:** GetJOBS — Secure Recruitment and Job Application System

This project demonstrates microservice architecture,
containerization, secure application development,
defensive programming and application security testing.

## License

ISC — as specified in `package.json`.