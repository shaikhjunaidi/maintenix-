# Maintenix — System Architecture

**Official Title:** Maintenix: A Web-Based Facility, Asset and Maintenance Management System  
**Tagline:** Smart Infrastructure. Simplified Maintenance.

---

## 1. Architectural Overview

Maintenix follows a clean, layered client-server architecture built with **Vanilla HTML5/CSS3/JS** on the frontend, **Node.js + Express.js** on the backend, and **MySQL 8** as the relational data store.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Browser (Frontend SPA-lite)                      │
│  HTML5 + CSS3 + Vanilla JS (Fetch API, Chart.js, Lucide Icons)          │
│  ├── Public Login (index.html)                                          │
│  ├── Admin Portal (pages/admin/*.html)                                  │
│  ├── Employee/Student Portal (pages/employee/*.html)                    │
│  └── Maintenance Staff Portal (pages/staff/*.html)                      │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS / HTTP REST + Session Cookies
                                    │ + X-CSRF-Token header on mutations
┌───────────────────────────────────▼─────────────────────────────────────┐
│                      Express.js Backend (backend/)                      │
│  ├── Security Layer: Helmet, CORS, Rate Limiter, express-session, CSRF  │
│  ├── Middleware: requireAuth, requireRole, validateRequest, upload       │
│  ├── Routes (/api/*) ──► Validators ──► Controllers ──► Services/Models │
│  └── Local File Store (backend/uploads/ -> served via auth-checked API) │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ mysql2/promise Connection Pool
┌───────────────────────────────────▼─────────────────────────────────────┐
│                         MySQL Database (maintenix_db)                   │
│  14 Normalized Tables with FK Constraints, Indexes & Transactions       │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Folder Structure

```text
maintenix/
├── frontend/
│   ├── index.html                        # Login page
│   ├── assets/
│   │   ├── css/
│   │   │   ├── main.css                  # Design tokens, typography, reset, components
│   │   │   ├── layout.css                # Sidebar, topbar, responsive grid, modals
│   │   │   └── auth.css                  # Login page styling
│   │   ├── js/
│   │   │   ├── api.js                    # Fetch wrapper, CSRF handling, error formatting
│   │   │   ├── auth.js                   # Session bootstrap, role guard, logout
│   │   │   ├── layout.js                 # Shared sidebar/topbar, breadcrumbs, notification bell
│   │   │   ├── utils.js                  # Formatting, badges, CSV export, toast/confirm UI
│   │   │   ├── admin/                    # Admin page controllers
│   │   │   ├── employee/                 # Employee/Student page controllers
│   │   │   └── staff/                    # Maintenance staff page controllers
│   │   └── images/
│   │       └── logo.svg                  # Maintenix SVG brand mark
│   └── pages/
│       ├── admin/                        # 12 Admin views
│       ├── employee/                     # 5 Employee views
│       └── staff/                        # 7 Maintenance Staff views
├── backend/
│   ├── config/
│   │   ├── database.js                   # mysql2/promise pool & transaction helper
│   │   └── env.js                        # Validated environment configuration
│   ├── controllers/                      # HTTP request/response orchestration
│   ├── middleware/
│   │   ├── auth.js                       # requireAuth, requireRole
│   │   ├── csrf.js                       # Synchronizer token CSRF protection
│   │   ├── errorHandler.js               # Centralized error handler & 404 handler
│   │   ├── rateLimiter.js                # Auth route rate limiting
│   │   ├── upload.js                     # Multer image validation (ext, MIME, size)
│   │   └── validate.js                   # Input validation & sanitization helpers
│   ├── models/                           # Parameterized SQL queries & DB models
│   ├── routes/                           # Express routers grouped by module
│   ├── services/                         # Transactional workflows, notifications, audit logs
│   ├── utils/
│   │   ├── AppError.js                   # Typed HTTP errors
│   │   └── helpers.js                    # Code generators, safe pagination, CSV helpers
│   ├── validators/                       # Schema validation rules per module
│   ├── uploads/                          # Uploaded images (gitignored except .gitkeep)
│   ├── app.js                            # Express app setup (middleware, routes, static)
│   └── server.js                         # Server startup & DB connectivity check
├── database/
│   ├── schema.sql                        # Database, 14 tables, FKs, indexes
│   └── seed.sql                          # Default roles, org, categories, demo accounts & records
├── docs/
│   ├── architecture.md
│   └── database-design.md
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 3. Core Workflows & Transactions

1. **Maintenance Request Lifecycle**
   `Submitted` → `Approved` → `Assigned` → `In Progress` → `Resolved` → `Closed`  
   (Supports `Rejected` from Submitted/Approved, and `Reopened` from Resolved/Closed.)
   - Every transition executes inside a MySQL transaction:
     1. Updates `maintenance_requests` status (and `resolved_at` / `closed_at` timestamps).
     2. Inserts an immutable audit trail entry in `maintenance_updates`.
     3. Creates user notifications in `notifications`.
     4. Writes an entry to `activity_logs`.

2. **Task Assignment & Reassignment**
   - Validates that the target user exists, is active, and holds the `staff` role.
   - Marks any prior active assignment for the request as `reassigned` (or deactivated) and creates the new `maintenance_assignments` row.
   - Updates `maintenance_requests.status` to `Assigned` (unless already `In Progress` during reassignment).
   - Notifies the assigned staff member and logs the action.

3. **Preventive Maintenance**
   - Schedules recurring inspections (`weekly`, `monthly`, `quarterly`, `half_yearly`, `yearly`, `custom`).
   - Marking a preventive schedule completed logs completion details, records activity, and automatically advances `next_due_date` based on frequency while keeping `last_completed_at`.

4. **Security & Isolation**
   - Passwords hashed with `bcrypt` (cost factor 12).
   - `express-session` backed by MySQL (`express-mysql-session` or custom MySQL session store) or secure server-side store with `httpOnly`, `sameSite: 'lax'`, and `secure` in production.
   - CSRF token issued via `GET /api/auth/csrf-token` (or included in `/api/auth/me`) and verified on all state-changing routes (`POST`, `PUT`, `PATCH`, `DELETE`) except login (which is rate-limited and rotates session ID).
   - Uploaded photos are stored outside public static root (`backend/uploads/`) and served through `/api/uploads/:filename` only to authenticated users authorized for that record.
