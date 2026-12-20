## Version 0.7.0 — Secure File Upload Microservice

### Features

- Applicant resume management
- PDF resume upload
- Resume replacement and deletion
- Authenticated resume download
- File ownership verification
- Private file storage
- Dashboard sidebar integration

### File Upload Microservice

Port: 3004

The file upload microservice manages applicant resumes
independently from the authentication, user management
and recruitment microservices.

### Technologies Used

- Express.js
- Express Raw Middleware
- Node.js File System
- Node.js Path
- Node.js Crypto
- Express Rate Limit
- Fetch API

### Security Features

- Session-based authentication
- Role-based access control
- File ownership verification
- PDF file signature validation
- Maximum file size of 5 MB
- Server-controlled filenames
- Private file storage
- Internal service authentication
- Request rate limiting
- CSRF protection

### REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/files/resume | Retrieve resume information |
| POST | /api/files/resume | Upload or replace resume |
| GET | /api/files/resume/download | Download resume |
| DELETE | /api/files/resume | Delete resume |

### Start File Upload Microservice

```bash
npm run start:files
```

Uploaded resumes are stored in `data/resumes/`.

The storage directory is automatically created when
the file upload microservice starts and is excluded
from Git version control.

Resume access is currently restricted to the owner.
Malware scanning and HTTPS deployment are planned
security improvements.