## Version 1.5.0: User Management and Role-Based Access Control

### Implemented Features
- Independent User Management Service on port 3002
- Dedicated user management database
- Authenticated user dashboard
- Personal profile management
- Password modification and confirmation
- Administrator account management
- Role-Based Access Control (RBAC)
- Inter-service session verification

### Database
- getjobs_user_db
- profiles table

### Security Implementations
- Server-side authorization
- Resource ownership verification
- IDOR prevention
- Parameterized SQL queries
- Administrator-only API endpoints
- Current password verification
- Bcrypt password hashing
- Session invalidation after password changes
- Session invalidation after role changes
- Password change rate limiting
- Least-privilege database permissions
- Safe DOM manipulation

### API Endpoints
| Method | Endpoint | Access |
|---|---|---|
| GET | /api/users/profile | Authenticated user |
| POST | /api/users/profile | Profile owner |
| POST | /api/auth/password | Authenticated user |
| GET | /api/auth/accounts | Administrator |
| POST | /api/auth/role | Administrator |

### Running the Application
Terminal 1: npm run start:auth

Terminal 2: npm run start:users

Terminal 3: npm start

### Current Limitations
- Local development environment only
- HTTPS implementation pending
- Profile fields currently limited to phone and bio
- Employer recruitment features will be implemented
  in Version 1.6.0