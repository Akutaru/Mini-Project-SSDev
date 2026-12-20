## Version 0.8.0 — Audit Logging and Security Monitoring

### Features

- Centralized audit logging
- Successful and failed login monitoring
- Registration and logout activity tracking
- Password change and user role modification logging
- User profile activity logging
- Recruitment activity logging
- Resume upload, download and deletion logging
- Unauthorized API access monitoring
- Administrator security monitoring dashboard
- Security statistics for the last 24 hours
- Actual user names displayed in audit logs
- Affected resource identification
- Audit log pagination with 10 records per page
- Manual audit log refresh

### Audit Logging Microservice

Port: 3005

The audit logging microservice collects security events and
application activities from the existing GetJOBS microservices.

Audit records are stored in a separate MySQL database named
`getjobs_audit_db`.

Only authenticated administrators can access the security
monitoring dashboard and retrieve audit records.

### Technologies Used

- Node.js
- Express.js
- JavaScript
- HTML5
- CSS3
- MySQL
- MySQL2
- Fetch API
- Express Middleware
- dotenv

### Security Features

- Administrator-only audit access
- Role-based access control (RBAC)
- Internal service authentication
- Centralized security event logging
- Authentication failure monitoring
- Unauthorized access monitoring
- Parameterized SQL queries
- Audit event validation
- Least-privilege database access
- Append-only audit storage at the application account level
- Sensitive data exclusion from audit logs
- Background audit event processing

### Audit Log Fields

| Field | Description |
|-------|-------------|
| Date and Time | Recorded event timestamp |
| Service | Microservice responsible for the event |
| Action | Activity performed |
| Actor | User responsible for the activity, if known |
| Affected Resource | Related user, job or application |
| Status | HTTP response status |

### REST API Endpoints

#### Audit Logging Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/audit/events | Retrieve latest 100 audit events |
| GET | /api/audit/summary | Retrieve security statistics |

Audit API endpoints are restricted to administrators.

Audit event creation is handled internally by the microservices
and is not exposed through the public API gateway.

### Database Storage

Audit records are stored in:

`getjobs_audit_db.audit_logs`

| Column | Data Type | Description |
|--------|-----------|-------------|
| id | BIGINT UNSIGNED | Unique audit event ID |
| service | VARCHAR(30) | Microservice name |
| action | VARCHAR(50) | Recorded activity |
| actor_id | INT UNSIGNED | User responsible for the activity |
| target_id | INT UNSIGNED | Related resource identifier |
| status_code | SMALLINT UNSIGNED | HTTP response code |
| created_at | TIMESTAMP | Event timestamp |

The audit database account has SELECT and INSERT privileges
without UPDATE or DELETE privileges.

### Database Configuration

Existing installations upgrading from Version 0.7.1 must execute:

`database/audit-schema.sql`

Configure the audit database account and the required environment
variables in `.env`.

### Microservice Architecture

| Component | Port | Responsibility |
|-----------|------|----------------|
| API Gateway | 3000 | Frontend hosting and API routing |
| Authentication Microservice | 3001 | Authentication and session management |
| User Management Microservice | 3002 | User profiles and account management |
| Recruitment Microservice | 3003 | Job vacancies and applications |
| File Upload Microservice | 3004 | Resume upload and file management |
| Audit Logging Microservice | 3005 | Security event logging and monitoring |

### Start the Application

Install the required dependencies:

```bash
npm install
```

Ensure MySQL Server is running and all required database schemas,
database accounts and environment variables are configured.

Open six separate terminals in the GetJOBS project directory.
Start the audit service before the remaining services.

#### Terminal 1 — API Gateway

```bash
npm start
```

#### Terminal 2 — Authentication Microservice

```bash
npm run start:auth
```

#### Terminal 3 — User Management Microservice

```bash
npm run start:users
```

#### Terminal 4 — Recruitment Microservice

```bash
npm run start:recruitment
```

#### Terminal 5 — File Upload Microservice

```bash
npm run start:files
```

#### Terminal 6 — Audit Logging Microservice

```bash
npm run start:audit
```

Once all services are running, access GetJOBS at:

http://localhost:3000

### Known Limitations

- Audit logging uses asynchronous, best-effort event processing.
- Audit events may be lost when the audit service is unavailable.
- The dashboard displays the latest 100 audit events.
- User names are resolved using current account information.
- Automated security alerts are not yet implemented.
- PDF malware scanning remains a planned improvement.
- HTTPS deployment and comprehensive security testing are pending.
