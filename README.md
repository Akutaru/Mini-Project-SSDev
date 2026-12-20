
## Version 0.6.0: Recruitment Microservice and Job Application Management

### Implemented Features
- Independent Recruitment Microservice on port 3003
- Employer job vacancy management
- Create, retrieve, update and close job vacancies
- Applicant job application submission
- Cover letter submission
- Application status tracking
- Employer application management
- Integration with authentication and user management

### Technologies Used
- Node.js
- Express.js
- MySQL
- MySQL2
- REST API
- HTML, CSS and JavaScript
- Postman for API testing

### Security Implementations
- Role-Based Access Control
- Resource ownership verification
- IDOR prevention
- Parameterized SQL queries
- Server-side input validation
- Duplicate application prevention
- Internal API key authentication
- Secure session verification
- Application status validation
- Soft deletion of job vacancies

### Database Structure
- getjobs_db.jobs
- getjobs_db.applications

Existing installations must execute
database/recruitment-migration.sql once.

New installations use the updated database/schema.sql.

### Running the Application

Terminal 1:
npm run start:auth

Terminal 2:
npm run start:users

Terminal 3:
npm run start:recruitment

Terminal 4:
npm start

### Current Limitations
- Local development environment only
- Resume upload will be implemented in Version 0.7.0
- Applicants are identified by account ID in the employer view
- HTTPS configuration is pending
