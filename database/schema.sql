-- =============================================================================
-- Maintenix Database Schema
-- Database: maintenix_db
-- Engine: MySQL 8.0+ (InnoDB, utf8mb4)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS maintenix_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE maintenix_db;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Drop tables in reverse dependency order for clean re-initialization
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS system_settings;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS preventive_maintenance;
DROP TABLE IF EXISTS maintenance_updates;
DROP TABLE IF EXISTS maintenance_assignments;
DROP TABLE IF EXISTS maintenance_requests;
DROP TABLE IF EXISTS maintenance_categories;
DROP TABLE IF EXISTS assets;
DROP TABLE IF EXISTS asset_categories;
DROP TABLE IF EXISTS facilities;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS organizations;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- 1. organizations
-- -----------------------------------------------------------------------------
CREATE TABLE organizations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  type ENUM('College', 'University', 'Office', 'Corporate Company', 'Commercial Building', 'Other') NOT NULL DEFAULT 'College',
  address VARCHAR(255) DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  state VARCHAR(100) DEFAULT NULL,
  postal_code VARCHAR(20) DEFAULT NULL,
  country VARCHAR(100) DEFAULT 'India',
  phone VARCHAR(30) DEFAULT NULL,
  email VARCHAR(150) DEFAULT NULL,
  website VARCHAR(200) DEFAULT NULL,
  logo_path VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. roles
-- -----------------------------------------------------------------------------
CREATE TABLE roles (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(30) NOT NULL,
  display_name VARCHAR(60) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. users
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  role_id TINYINT UNSIGNED NOT NULL,
  employee_code VARCHAR(30) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) DEFAULT NULL,
  department VARCHAR(100) DEFAULT NULL,
  designation VARCHAR(100) DEFAULT NULL,
  specialization VARCHAR(120) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_employee_code (employee_code),
  KEY idx_users_org_role (organization_id, role_id),
  KEY idx_users_active (is_active),
  CONSTRAINT fk_users_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_users_role
    FOREIGN KEY (role_id) REFERENCES roles (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. facilities
-- -----------------------------------------------------------------------------
CREATE TABLE facilities (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  facility_code VARCHAR(30) NOT NULL,
  name VARCHAR(150) NOT NULL,
  facility_type VARCHAR(80) NOT NULL,
  building VARCHAR(100) NOT NULL,
  floor VARCHAR(50) NOT NULL,
  room_number VARCHAR(40) DEFAULT NULL,
  capacity INT UNSIGNED DEFAULT NULL,
  description TEXT DEFAULT NULL,
  status ENUM('Active', 'Under Maintenance', 'Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_facilities_code (facility_code),
  KEY idx_facilities_org_status (organization_id, status),
  KEY idx_facilities_building (building),
  KEY idx_facilities_type (facility_type),
  CONSTRAINT fk_facilities_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. asset_categories
-- -----------------------------------------------------------------------------
CREATE TABLE asset_categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_asset_cat_org_name (organization_id, name),
  CONSTRAINT fk_asset_categories_org
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. assets
-- -----------------------------------------------------------------------------
CREATE TABLE assets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  facility_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  asset_code VARCHAR(40) NOT NULL,
  name VARCHAR(150) NOT NULL,
  brand_model VARCHAR(120) DEFAULT NULL,
  serial_number VARCHAR(100) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  purchase_date DATE DEFAULT NULL,
  warranty_expiry DATE DEFAULT NULL,
  purchase_cost DECIMAL(12, 2) DEFAULT NULL,
  asset_condition ENUM('Excellent', 'Good', 'Fair', 'Poor', 'Damaged') NOT NULL DEFAULT 'Good',
  status ENUM('Active', 'Under Maintenance', 'Inactive', 'Retired') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_assets_code (asset_code),
  KEY idx_assets_facility (facility_id),
  KEY idx_assets_category (category_id),
  KEY idx_assets_status (status),
  KEY idx_assets_condition (asset_condition),
  CONSTRAINT fk_assets_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assets_facility
    FOREIGN KEY (facility_id) REFERENCES facilities (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assets_category
    FOREIGN KEY (category_id) REFERENCES asset_categories (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. maintenance_categories
-- -----------------------------------------------------------------------------
CREATE TABLE maintenance_categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  default_priority ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_maint_cat_org_name (organization_id, name),
  CONSTRAINT fk_maint_categories_org
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 8. maintenance_requests
-- -----------------------------------------------------------------------------
CREATE TABLE maintenance_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  request_number VARCHAR(30) NOT NULL,
  requester_id INT UNSIGNED NOT NULL,
  facility_id INT UNSIGNED NOT NULL,
  asset_id INT UNSIGNED DEFAULT NULL,
  category_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  priority ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
  status ENUM('Submitted', 'Approved', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'Rejected', 'Reopened') NOT NULL DEFAULT 'Submitted',
  attachment_path VARCHAR(255) DEFAULT NULL,
  rejection_reason TEXT DEFAULT NULL,
  resolution_summary TEXT DEFAULT NULL,
  verified_by INT UNSIGNED DEFAULT NULL,
  resolved_at TIMESTAMP NULL DEFAULT NULL,
  closed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_requests_number (request_number),
  KEY idx_requests_status (status),
  KEY idx_requests_priority (priority),
  KEY idx_requests_requester (requester_id),
  KEY idx_requests_facility (facility_id),
  KEY idx_requests_asset (asset_id),
  KEY idx_requests_category (category_id),
  KEY idx_requests_created_at (created_at),
  CONSTRAINT fk_requests_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_requests_requester
    FOREIGN KEY (requester_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_requests_facility
    FOREIGN KEY (facility_id) REFERENCES facilities (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_requests_asset
    FOREIGN KEY (asset_id) REFERENCES assets (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_requests_category
    FOREIGN KEY (category_id) REFERENCES maintenance_categories (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_requests_verified_by
    FOREIGN KEY (verified_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 9. maintenance_assignments
-- -----------------------------------------------------------------------------
CREATE TABLE maintenance_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id INT UNSIGNED NOT NULL,
  staff_id INT UNSIGNED NOT NULL,
  assigned_by INT UNSIGNED NOT NULL,
  instructions TEXT DEFAULT NULL,
  deadline DATETIME DEFAULT NULL,
  status ENUM('Assigned', 'Accepted', 'In Progress', 'Completed', 'Reassigned', 'Cancelled') NOT NULL DEFAULT 'Assigned',
  is_current TINYINT(1) NOT NULL DEFAULT 1,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMP NULL DEFAULT NULL,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assign_request_current (request_id, is_current),
  KEY idx_assign_staff_status (staff_id, status),
  KEY idx_assign_deadline (deadline),
  CONSTRAINT fk_assignments_request
    FOREIGN KEY (request_id) REFERENCES maintenance_requests (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_staff
    FOREIGN KEY (staff_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_assigned_by
    FOREIGN KEY (assigned_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 10. maintenance_updates
-- -----------------------------------------------------------------------------
CREATE TABLE maintenance_updates (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  update_type ENUM('Status Change', 'Progress Note', 'Comment', 'Assignment', 'Verification', 'Attachment') NOT NULL DEFAULT 'Comment',
  old_status VARCHAR(30) DEFAULT NULL,
  new_status VARCHAR(30) DEFAULT NULL,
  note TEXT NOT NULL,
  photo_path VARCHAR(255) DEFAULT NULL,
  is_internal TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_updates_request_created (request_id, created_at),
  KEY idx_updates_user (user_id),
  CONSTRAINT fk_updates_request
    FOREIGN KEY (request_id) REFERENCES maintenance_requests (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_updates_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 11. preventive_maintenance
-- -----------------------------------------------------------------------------
CREATE TABLE preventive_maintenance (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  schedule_code VARCHAR(30) NOT NULL,
  title VARCHAR(180) NOT NULL,
  maintenance_type VARCHAR(100) NOT NULL,
  facility_id INT UNSIGNED DEFAULT NULL,
  asset_id INT UNSIGNED DEFAULT NULL,
  assigned_staff_id INT UNSIGNED DEFAULT NULL,
  frequency ENUM('Weekly', 'Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'Custom') NOT NULL DEFAULT 'Monthly',
  custom_interval_days INT UNSIGNED DEFAULT NULL,
  start_date DATE NOT NULL,
  next_due_date DATE NOT NULL,
  last_completed_at TIMESTAMP NULL DEFAULT NULL,
  last_completion_notes TEXT DEFAULT NULL,
  instructions TEXT DEFAULT NULL,
  status ENUM('Active', 'Paused', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Active',
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pm_code (schedule_code),
  KEY idx_pm_due_status (next_due_date, status),
  KEY idx_pm_staff (assigned_staff_id),
  KEY idx_pm_facility (facility_id),
  KEY idx_pm_asset (asset_id),
  CONSTRAINT fk_pm_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pm_facility
    FOREIGN KEY (facility_id) REFERENCES facilities (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_pm_asset
    FOREIGN KEY (asset_id) REFERENCES assets (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_pm_staff
    FOREIGN KEY (assigned_staff_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_pm_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 12. notifications
-- -----------------------------------------------------------------------------
CREATE TABLE notifications (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  related_request_id INT UNSIGNED DEFAULT NULL,
  related_pm_id INT UNSIGNED DEFAULT NULL,
  title VARCHAR(160) NOT NULL,
  message VARCHAR(500) NOT NULL,
  type ENUM('request', 'assignment', 'status', 'completion', 'preventive', 'system') NOT NULL DEFAULT 'system',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user_read (user_id, is_read, created_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_notifications_request
    FOREIGN KEY (related_request_id) REFERENCES maintenance_requests (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_notifications_pm
    FOREIGN KEY (related_pm_id) REFERENCES preventive_maintenance (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 13. activity_logs
-- -----------------------------------------------------------------------------
CREATE TABLE activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED DEFAULT NULL,
  action VARCHAR(80) NOT NULL,
  module VARCHAR(60) NOT NULL,
  record_id VARCHAR(60) DEFAULT NULL,
  details VARCHAR(500) DEFAULT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_activity_module_created (module, created_at),
  KEY idx_activity_user_created (user_id, created_at),
  CONSTRAINT fk_activity_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 14. system_settings
-- -----------------------------------------------------------------------------
CREATE TABLE system_settings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organization_id INT UNSIGNED NOT NULL,
  setting_key VARCHAR(80) NOT NULL,
  setting_value TEXT DEFAULT NULL,
  setting_group VARCHAR(50) NOT NULL DEFAULT 'general',
  description VARCHAR(255) DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_settings_org_key (organization_id, setting_key),
  CONSTRAINT fk_settings_organization
    FOREIGN KEY (organization_id) REFERENCES organizations (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Sessions Table (for express-mysql-session)
-- -----------------------------------------------------------------------------
CREATE TABLE sessions (
  session_id VARCHAR(128) COLLATE utf8mb4_bin NOT NULL,
  expires INT UNSIGNED NOT NULL,
  data MEDIUMTEXT COLLATE utf8mb4_bin,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
