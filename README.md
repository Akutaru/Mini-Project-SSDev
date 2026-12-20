## Version 0.7.1 — Application Document Attachments and Secure Recruiter Access

### Features

- Applicant resume management
- PDF resume upload, replacement and deletion
- Authenticated resume download
- Automatic resume attachment during job applications
- Optional PDF cover letter upload
- Preservation of original submitted documents
- Secure recruiter access to application documents
- Recruiter job ownership verification
- Private file storage
- Application document storage using MySQL MEDIUMBLOB
- Improved dashboard sidebar navigation
- Redesigned job application form
- Automatic job selection and scrolling when clicking Apply Now
- Consistent download and delete button styling

### File Upload Microservice

Port: 3004

The file upload microservice manages applicant resumes independently
from the authentication, user management and recruitment microservices.

Applicants can upload, download, replace and delete their resumes
through the dashboard.

### Recruitment Microservice Integration

Port: 3003

The recruitment microservice communicates with the file upload
microservice to retrieve the applicant's current resume during
job application submission.

The resume and optional cover letter are stored as independent
document copies in the recruitment database.

Replacing or deleting the current resume does not affect documents
attached to previously submitted applications.

Recruiters can only download documents belonging to applications
submitted for their own job vacancies.

### Technologies Used

- HTML5
- CSS3
- JavaScript
- Node.js
- Express.js
- Express Raw Middleware
- Express Rate Limit
- Node.js File System
- Node.js Path
- Node.js Crypto
- MySQL
- MySQL MEDIUMBLOB
- MySQL2
- Fetch API
- dotenv

### Security Features

- Session-based authentication
- Role-based access control (RBAC)
- Application-level access control
- File ownership verification
- Recruiter job ownership verification
- PDF file signature validation
- Maximum file size of 5 MB per document
- Server-controlled filenames
- Private file storage
- Parameterized SQL queries
- Internal service authentication
- Request rate limiting
- CSRF protection
- Insecure Direct Object Reference (IDOR) prevention
- Restricted document download endpoints
- Sensitive document cache prevention

### REST API Endpoints

#### File Upload Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/files/resume | Retrieve resume information |
| POST | /api/files/resume | Upload or replace resume |
| GET | /api/files/resume/download | Download resume |
| DELETE | /api/files/resume | Delete resume |

#### Recruitment Microservice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/jobs | Retrieve available jobs |
| POST | /api/jobs | Publish a job vacancy |
| GET | /api/jobs/mine | Retrieve employer-owned jobs |
| PUT | /api/jobs/:id | Update a job vacancy |
| DELETE | /api/jobs/:id | Close a job vacancy |
| POST | /api/jobs/:id/apply | Submit application with documents |
| GET | /api/applications/me | Retrieve applicant's applications |
| GET | /api/jobs/:id/applications | Retrieve received applications |
| PATCH | /api/applications/:id/status | Update application status |
| GET | /api/applications/:id/documents/resume | Download submitted resume |
| GET | /api/applications/:id/documents/cover-letter | Download submitted cover letter |

### Document Storage

Current applicant resumes are stored in:

`data/resumes/`

The storage directory is automatically created when the file upload
microservice starts and is excluded from Git version control.

Submitted application documents are stored in the `applications`
table within `getjobs_db`.

| Column | Data Type | Description |
|--------|-----------|-------------|
| resume_pdf | MEDIUMBLOB | Submitted resume copy |
| cover_letter_pdf | MEDIUMBLOB | Optional submitted cover letter |

### Database Migration

Existing installations upgrading from Version 0.7.0 must execute:

`database/application-documents-migration.sql`

New installations can use the updated `database/schema.sql`.

### Microservice Architecture

| Component | Port | Responsibility |
|-----------|------|----------------|
| API Gateway | 3000 | Frontend hosting and API routing |
| Authentication Microservice | 3001 | Authentication and session management |
| User Management Microservice | 3002 | User profiles and account management |
| Recruitment Microservice | 3003 | Job vacancies and applications |
| File Upload Microservice | 3004 | Resume upload and file management |

### Start the Application

Install the required dependencies:

```bash
npm install
```

Ensure MySQL Server is running and all required database schemas
and environment variables are configured.

Open five separate terminals in the GetJOBS project directory.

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

Once all services are running, access GetJOBS at:

http://localhost:3000

### Known Limitations

- PDF validation currently uses basic file signature validation
  and does not include malware scanning.
- HTTPS deployment remains a planned security improvement.
- Applications submitted before Version 0.7.1 do not automatically
  receive document attachments.
- Database backups containing application documents must be
  protected and excluded from Git version control.
