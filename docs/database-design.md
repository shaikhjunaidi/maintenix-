# Maintenix — Database Design (`maintenix_db`)

## 1. Overview

`maintenix_db` is a normalized MySQL 8 relational database comprising **14 tables** with strict foreign key constraints, composite indexes for query performance, unique business identifiers, and soft-deletion / referential protection for historical maintenance records.

---

## 2. Table Inventory

| # | Table Name | Purpose |
|---|------------|---------|
| 1 | `organizations` | Organization profile (name, type, address, contact, logo) |
| 2 | `roles` | System roles (`admin`, `employee`, `staff`) |
| 3 | `users` | User accounts, hashed passwords, department/phone, active status |
| 4 | `facilities` | Physical spaces (code, building, floor, capacity, status) |
| 5 | `asset_categories` | Configurable asset classifications |
| 6 | `assets` | Tracked equipment/assets linked to facilities and categories |
| 7 | `maintenance_categories` | Configurable complaint/maintenance categories |
| 8 | `maintenance_requests` | Core service tickets with unique request numbers & workflow state |
| 9 | `maintenance_assignments` | Staff task assignments, deadlines, instructions, active status |
| 10 | `maintenance_updates` | Chronological status changes, progress notes, comments, repair photos |
| 11 | `preventive_maintenance` | Recurring scheduled maintenance plans for facilities/assets |
| 12 | `notifications` | User-targeted internal notifications with read tracking |
| 13 | `activity_logs` | System-wide audit trail of user actions and entity references |
| 14 | `system_settings` | Configurable organization/system key-value settings |

---

## 3. Entity Relationship Summary

- `organizations (1) ──< (N) users`
- `organizations (1) ──< (N) facilities`
- `organizations (1) ──< (N) system_settings`
- `roles (1) ──< (N) users`
- `facilities (1) ──< (N) assets`
- `asset_categories (1) ──< (N) assets`
- `users (1) ──< (N) maintenance_requests` (as `requester_id`)
- `facilities (1) ──< (N) maintenance_requests`
- `assets (1) ──< (N) maintenance_requests` (nullable, `ON DELETE SET NULL` or restricted)
- `maintenance_categories (1) ──< (N) maintenance_requests`
- `maintenance_requests (1) ──< (N) maintenance_assignments`
- `users (1) ──< (N) maintenance_assignments` (`staff_id`, `assigned_by`)
- `maintenance_requests (1) ──< (N) maintenance_updates`
- `users (1) ──< (N) maintenance_updates` (`user_id`)
- `facilities (1) ──< (N) preventive_maintenance`
- `assets (1) ──< (N) preventive_maintenance`
- `users (1) ──< (N) preventive_maintenance` (`assigned_staff_id`, `created_by`)
- `users (1) ──< (N) notifications` (`user_id`)
- `maintenance_requests (1) ──< (N) notifications` (`related_request_id`)
- `users (1) ──< (N) activity_logs` (`user_id`)

---

## 4. Deletion & Integrity Strategy

- **Facilities & Assets:** Deletion is blocked (`409 Conflict`) if linked to non-archived `maintenance_requests` or `preventive_maintenance` schedules, or soft-deactivated (`is_active = 0` / status `Retired`/`Inactive`) to preserve maintenance history.
- **Users:** Users are deactivated (`is_active = 0`) rather than hard-deleted so historical complaints, assignments, and audit logs remain intact.
- **Cascade Rules:** `maintenance_assignments` and `maintenance_updates` reference `maintenance_requests` with `ON DELETE RESTRICT` in normal operations (requests are closed/archived, never orphaned).
