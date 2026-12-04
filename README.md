# Maintenix

## Maintenix: A Web-Based Facility, Asset and Maintenance Management System

**Tagline:** *Smart Infrastructure. Simplified Maintenance.*  
**Live Deployment:** https://maintenix-g12f.onrender.com  
**Repository:** https://github.com/shaikhjunaidi/maintenix-

---

## 1. Project Introduction

**Maintenix** is a centralized, full-stack web application designed to streamline facility operations, equipment asset tracking, preventive maintenance scheduling, and service request management for organizations such as colleges, universities, corporate offices, and commercial buildings.

Built using standard **HTML5, CSS3, Vanilla JavaScript, Node.js, Express.js, and MySQL 8**, Maintenix provides role-based portals for Administrators, Employees/Students, and Maintenance Staff backed by a normalized relational database.

---

## 2. Real-World Problem Statement

In many colleges, offices, and commercial facilities, maintenance complaints (such as faulty air conditioners, broken classroom projectors, plumbing leaks, or electrical issues) are reported informally via phone calls, WhatsApp messages, verbal complaints, or paper registers.

This leads to several operational problems:
- Complaints are easily forgotten, duplicated, or lost without a ticket number.
- Administrators lack visibility into technician workload and repair turnaround time.
- Equipment repair history and warranty records are scattered or unrecorded.
- Recurring preventive servicing (such as UPS checks or AC filter cleaning) is often missed until breakdowns occur.
- No centralized audit trail or analytics exist to evaluate facility reliability or staff performance.

---

## 3. Proposed Solution

Maintenix replaces ad-hoc complaint handling with a structured, auditable digital workflow:
1. **Employees or students** log in, select the facility and optional asset, attach a supporting photo, and submit a tracked maintenance request.
2. **Administrators** review requests, approve or reject them, assign technicians with deadlines and instructions, and verify completed repairs before closure.
3. **Maintenance staff** view assigned tasks, update progress notes, upload completion photographs, and resolve tasks or complete preventive maintenance cycles.
4. **All actions** are stored in MySQL inside transactional workflows with internal notifications and activity logs.

---

## 4. Project Objectives

- Centralize facility, asset, and maintenance complaint records in a relational MySQL database.
- Enforce strict role-based access control across Administrator, Employee/Student, and Maintenance Staff portals.
- Digitize the complete request lifecycle from submission to assignment, repair, verification, and closure.
- Enable preventive maintenance scheduling with automatic next-due-date calculation and overdue detection.
- Provide real-time dashboards, filterable reports, CSV exports, and print-ready summaries from live database records.
- Implement industry-standard security controls including bcrypt password hashing, MySQL-backed HTTP-only sessions, CSRF protection, rate limiting, and validated image uploads.

---

## 5. Scope of the Project

Maintenix supports multiple organization types (Colleges, Universities, Offices, Corporate Companies, Commercial Buildings, and Others) through configurable organization profiles, facility types, asset categories, maintenance categories, and workflow settings.

The system covers:
- Authentication, profile management, and role-based portal redirection
- Organization profile and system workflow settings
- Facility and asset registries with unique codes and maintenance history
- Maintenance complaint submission, photo uploads, status tracking, and comments
- Staff task assignment, reassignment, and progress tracking
- Preventive maintenance scheduling and completion logging
- Internal notifications, activity audit logs, and analytics reporting

---

## 6. Technologies Used

| Layer | Technologies |
|---|---|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+), Fetch API, Chart.js, Lucide Icons |
| **Backend** | Node.js, Express.js (RESTful API architecture) |
| **Database** | MySQL 8.0+ (`mysql2/promise` connection pool & transactions) |
| **Authentication & Security** | `express-session`, `express-mysql-session`, `bcrypt`, `helmet`, `express-rate-limit`, `express-validator`, Synchronizer CSRF Token |
| **File Uploads** | `multer` 2.x with extension, MIME type, size, and magic-byte validation |

---

## 7. System Requirements

- **Operating System:** Windows 10/11, macOS, or Linux
- **Node.js:** v18.0.0 or higher (tested on Node.js v24.22.2)
- **npm:** v9.0.0 or higher
- **MySQL Server:** MySQL 8.0+ (or compatible MariaDB)
- **Browser:** Modern Chrome, Edge, Firefox, or Safari

---

## 8. Main Features

- **Role-Specific Dashboards:** Live database KPIs, Chart.js trend & category visualizations, recent complaints, and overdue alerts.
- **Configurable Organization Setup:** Supports Colleges, Universities, Offices, Commercial Buildings, and custom categories.
- **Facility Management:** Unique facility codes, building/floor/room metadata, associated assets, and maintenance history.
- **Asset & Equipment Registry:** Unique asset codes, warranty dates, purchase cost, condition tracking, and full service history.
- **Maintenance Request Lifecycle:** `Submitted` → `Approved` → `Assigned` → `In Progress` → `Resolved` → `Closed` (plus `Rejected` and `Reopened`), with photo attachments and comment timelines.
- **Task Assignment & Workload Tracking:** Assign active staff with deadlines and instructions, track reassignments, and prevent assignment to inactive accounts.
- **Preventive Maintenance:** Recurring schedules (`Weekly`, `Monthly`, `Quarterly`, `Half-yearly`, `Yearly`, `Custom`) with overdue highlighting and automated next-due computation.
- **Internal Notifications & Audit Trail:** Database-stored notifications with unread badge counts, plus full `activity_logs` for administrators.
- **Reports & Analytics:** Filterable maintenance, facility/asset, staff performance, and preventive reports with CSV export and print layout.

---

## 9. User Roles and Permissions

| Role | Key Capabilities |
|---|---|
| **Administrator** | Manage organization & settings, manage users & staff, manage facilities & assets, configure categories, approve/reject/assign/verify/close requests, schedule preventive maintenance, view reports/CSV exports, view activity logs. |
| **Employee / Student** | View personal dashboard, submit new maintenance requests with photos, track personal request status and assigned technician info, add comments, reopen resolved/closed requests if unresolved, manage personal profile/password. |
| **Maintenance Staff** | View assigned tasks, start work (`In Progress`), post progress notes, upload repair completion photos, resolve tasks with summaries, complete assigned preventive maintenance cycles, manage personal profile/password. |

---

## 10. System Architecture

See [docs/architecture.md](docs/architecture.md) for the complete architecture diagram and workflow specifications.

The backend separates responsibilities into:
- **Routes (`backend/routes/`)** — Endpoint definitions and middleware wiring
- **Validators (`backend/validators/`)** — `express-validator` rules per module
- **Middleware (`backend/middleware/`)** — Authentication, role authorization, CSRF verification, rate limiting, upload validation, error handling
- **Controllers (`backend/controllers/`)** — Business logic, parameterized SQL queries, and transaction orchestration
- **Services (`backend/services/`)** — Shared notification and activity logging helpers

---

## 11. Folder Structure

```text
maintenix/
├── backend/
│   ├── config/
│   │   ├── database.js
│   │   └── env.js
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   │   └── smokeTest.js
│   ├── uploads/
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── createAdmin.js
│   │   ├── helpers.js
│   │   └── initDb.js
│   ├── validators/
│   ├── app.js
│   └── server.js
├── database/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   ├── architecture.md
│   └── database-design.md
├── frontend/
│   ├── assets/
│   │   ├── css/
│   │   ├── images/
│   │   └── js/
│   ├── pages/
│   │   ├── admin/
│   │   ├── employee/
│   │   └── staff/
│   └── index.html
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 12. Database Design & Table Descriptions

The MySQL database is named **`maintenix_db`** (documented in [docs/database-design.md](docs/database-design.md) and defined in [database/schema.sql](database/schema.sql)).

1. **`organizations`**: Stores organization name, type, address, contact info, and logo path.
2. **`roles`**: Stores system roles (`admin`, `employee`, `staff`).
3. **`users`**: User accounts, bcrypt password hashes, employee codes, department, specialization, and active status.
4. **`facilities`**: Physical spaces (facility code, type, building, floor, room number, capacity, status).
5. **`asset_categories`**: Configurable categories for equipment/assets.
6. **`assets`**: Equipment inventory linked to `facilities` and `asset_categories` with purchase/warranty/condition details.
7. **`maintenance_categories`**: Configurable issue categories with default priority levels.
8. **`maintenance_requests`**: Service tickets with unique request number, priority, status, requester, facility, optional asset, attachment, and timestamps.
9. **`maintenance_assignments`**: Tracks staff assignments, deadlines, instructions, and reassignment history (`is_current`).
10. **`maintenance_updates`**: Chronological timeline of status transitions, comments, progress notes, and repair photos.
11. **`preventive_maintenance`**: Recurring inspection plans with frequency, `next_due_date`, and completion records.
12. **`notifications`**: User-targeted notifications linked to requests or preventive schedules with read status.
13. **`activity_logs`**: Audit trail recording user actions, modules, record IDs, IP addresses, and timestamps.
14. **`system_settings`**: Configurable organization key-value settings (auto-approval, reminder window, currency).
15. **`sessions`**: Server-side Express session persistence table for `express-mysql-session`.

### Entity Relationship Explanation

- Each **Organization** owns **Users**, **Facilities**, **Asset Categories**, **Maintenance Categories**, **Assets**, **Maintenance Requests**, **Preventive Schedules**, and **System Settings**.
- Each **Facility** can contain many **Assets** and be referenced by many **Maintenance Requests**.
- Each **Maintenance Request** belongs to one **Requester (`users`)**, one **Facility**, one **Maintenance Category**, and optionally one **Asset**, and maintains a 1-to-many trail of **Assignments** and **Updates**.
- Historical records are protected using foreign key `RESTRICT` rules and soft deactivation (`is_active = 0` or `Retired` status).

---

## 13. API Overview

| Module | Endpoints |
|---|---|
| **Auth** | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/change-password` |
| **Organization & Settings** | `GET /api/organization`, `PUT /api/organization`, `GET /api/organization/settings`, `PUT /api/organization/settings` |
| **Categories** | `GET/POST/PUT/DELETE /api/categories/maintenance`, `GET/POST/PUT/DELETE /api/categories/assets` |
| **Users & Staff** | `GET/POST /api/users`, `GET /api/users/staff`, `GET/PUT /api/users/:id`, `PATCH /api/users/:id/status` |
| **Facilities** | `GET/POST /api/facilities`, `GET/PUT/DELETE /api/facilities/:id` |
| **Assets** | `GET/POST /api/assets`, `GET/PUT/DELETE /api/assets/:id` |
| **Maintenance Requests** | `GET/POST /api/maintenance`, `GET /api/maintenance/:id`, `PATCH /api/maintenance/:id/status`, `POST /api/maintenance/:id/comments` |
| **Assignments** | `GET/POST /api/assignments`, `PUT /api/assignments/:id`, `PATCH /api/assignments/:id/accept` |
| **Preventive Maintenance** | `GET/POST /api/preventive-maintenance`, `PUT/DELETE /api/preventive-maintenance/:id`, `POST /api/preventive-maintenance/:id/complete` |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` |
| **Reports & Logs** | `GET /api/reports/dashboard`, `GET /api/reports/maintenance`, `GET /api/reports/assets`, `GET /api/reports/staff`, `GET /api/reports/preventive`, `GET /api/reports/activity-logs` |
| **Uploads** | `GET /api/uploads/:filename` (authenticated & authorization-checked) |

---

## 14. Installation Instructions

### Step 1: Clone or Open the Project Directory

```bash
cd Maintenix
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Copy `.env.example` to `.env` and fill in your MySQL credentials and a strong random `SESSION_SECRET`:

```bash
# Windows PowerShell
Copy-Item .env.example .env
```

```env
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=maintenix_db
DB_CONNECTION_LIMIT=10

SESSION_SECRET=replace_with_a_long_random_secret_at_least_32_chars
SESSION_NAME=maintenix.sid
SESSION_MAX_AGE_MS=28800000

MAX_UPLOAD_SIZE_MB=5
UPLOAD_DIR=backend/uploads
```

### Step 4: Initialize MySQL Database & Seed Data

Ensure MySQL Server is running, then run the built-in initialization script (executes `database/schema.sql` and `database/seed.sql`):

```bash
npm run db:init
```

*(Alternatively, import `database/schema.sql` and `database/seed.sql` manually using MySQL Workbench or the `mysql` CLI.)*

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

### Step 5: Create the First Administrator (If Starting Without Seed Data)

If you initialized with `--schema-only` (`node backend/utils/initDb.js --schema-only`), create your first admin interactively:

```bash
node backend/utils/createAdmin.js
```

### Step 6: Start the Backend Server

```bash
npm start
```

For development with automatic restarts:

```bash
npm run dev
```

### Step 7: Access the Frontend

Open your browser and navigate to:

```text
http://localhost:3000
```

---

## 15. Sample Login Credentials (From `database/seed.sql`)

| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@maintenix.local` | `Admin@123` |
| **Employee / Student** | `ananya.sharma@maintenix.local` | `User@123` |
| **Employee / Student** | `rohan.verma@maintenix.local` | `User@123` |
| **Maintenance Staff** | `vikram.patel@maintenix.local` | `Staff@123` |
| **Maintenance Staff** | `meera.nair@maintenix.local` | `Staff@123` |

---

## 16. How to Use the Application

1. **Submit a Complaint (Employee/Student):** Sign in as an employee/student, go to **Submit Request**, choose the category, facility, optional asset, priority, describe the issue, optionally attach a photo, and submit.
2. **Approve & Assign (Administrator):** Sign in as admin, review the new ticket under **Maintenance Requests**, approve it, and assign an active staff member with a deadline.
3. **Execute & Resolve (Maintenance Staff):** Sign in as the assigned staff member, open **Assigned Tasks**, click **Start**, add progress notes or repair photos, and mark the task **Resolved** with a resolution summary.
4. **Verify & Close (Administrator):** Review the resolved ticket under **Maintenance Requests**, verify the completion summary/photo, and click **Verify & Close**.

---

## 17. Screenshots

*To add screenshots for academic documentation, start the application locally and capture views of the Login Page, Admin Dashboard, Maintenance Requests Detail Timeline, Employee Request Form, Staff Task Queue, and Reports & Analytics page.*

---

## 18. Production Deployment (Render + Managed MySQL)

Maintenix includes a ready-to-use [render.yaml](render.yaml) Blueprint configured for Render Web Services:
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Proxy & HTTPS Cookies:** Express enables `trust proxy` (`app.set('trust proxy', 1)`) so `httpOnly`, `sameSite: 'lax'`, and `secure: true` session cookies work behind Render's TLS reverse proxy.
- **External MySQL (SSL):** Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_SSL=true` in Render's Environment settings (compatible with Aiven, TiDB Cloud, SkySQL, Railway, or AWS RDS MySQL 8).
- **Schema Initialization:** Once the external MySQL database is reachable from your environment, run `npm run db:init` against those DB credentials to create all tables and seed accounts (or import `database/schema.sql`).
- **Persistent Uploads Note:** Render's default container filesystem is ephemeral across deploys; attach a Render Persistent Disk mounted at `backend/uploads` (or update `UPLOAD_DIR`) for permanent file persistence.

---

## 19. Security Features

- **Password Hashing:** `bcrypt` with cost factor 12; plain-text passwords are never stored or returned.
- **Session Security:** Server-side `express-mysql-session` store with `httpOnly`, `sameSite: 'lax'`, session ID regeneration on login, and rolling expiration.
- **CSRF Protection:** Per-session cryptographic token validated via `X-CSRF-Token` header with constant-time comparison (`crypto.timingSafeEqual`).
- **Role-Based Access Control:** Every backend route enforces `requireAuth` and `requireRole(...)`, plus ownership/assignment scoping on requests and uploaded photos.
- **SQL Injection Prevention:** All queries use `mysql2` parameterized placeholders (`?`).
- **Secure File Uploads:** Restricted to JPG, JPEG, PNG, and WEBP up to 5 MB, validated by extension, MIME type, and file header magic bytes, stored outside public static directories and served only via authenticated API.
- **HTTP Hardening & Rate Limiting:** `helmet` security headers (including strict CSP) and `express-rate-limit` on `/api/auth/login` and `/api/*`.

---

## 19. Known Limitations

- Uploaded images are stored on the local server filesystem (`backend/uploads/`) rather than cloud object storage.
- Notifications are internal in-app records stored in MySQL; email/SMS dispatch is not enabled by default.
- Preventive maintenance schedules advance automatically upon manual completion logging rather than via an external cron daemon.

---

## 20. Future Enhancements

- Automated email/SMS/push notifications via SMTP or webhook integrations.
- QR code generation and scanning for instant facility and asset issue reporting.
- Spare parts inventory and maintenance cost budgeting per asset.
- Multi-branch / multi-tenant campus hierarchy support.

---

## 21. Project Conclusion

Maintenix delivers a complete, production-structured facility, asset, and maintenance management platform that bridges the gap between issue reporters, facility administrators, and maintenance technicians using reliable relational data integrity and clean enterprise workflows.
