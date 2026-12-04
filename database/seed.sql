-- =============================================================================
-- Maintenix Sample Seed Data
-- Database: maintenix_db
-- Demo Credentials:
--   Admin:    admin@maintenix.local        / Admin@123
--   Employee: ananya.sharma@maintenix.local / User@123
--   Employee: rohan.verma@maintenix.local   / User@123
--   Staff:    vikram.patel@maintenix.local  / Staff@123
--   Staff:    meera.nair@maintenix.local    / Staff@123
-- =============================================================================

USE maintenix_db;

SET NAMES utf8mb4;

-- 1. Organization
INSERT INTO organizations (id, name, type, address, city, state, postal_code, country, phone, email, website)
VALUES
  (1, 'Horizon Institute of Technology', 'College', '14 Innovation Campus Road', 'Bengaluru', 'Karnataka', '560037', 'India', '+91 80 4123 7890', 'facilities@horizoncampus.edu', 'https://horizoncampus.edu');

-- 2. Roles
INSERT INTO roles (id, name, display_name, description)
VALUES
  (1, 'admin', 'Administrator', 'Full access to organization settings, facilities, assets, requests, staff, reports, and logs'),
  (2, 'employee', 'Employee / Student', 'Can report maintenance complaints, upload photos, and track personal requests'),
  (3, 'staff', 'Maintenance Staff', 'Handles assigned maintenance tasks, progress updates, repair photos, and preventive schedules');

-- 3. Users (bcrypt cost 12 hashes)
INSERT INTO users (id, organization_id, role_id, employee_code, full_name, email, password_hash, phone, department, designation, specialization, is_active)
VALUES
  (1, 1, 1, 'MX-ADM-001', 'Arjun Mehta', 'admin@maintenix.local', '$2b$12$mJ4bV4FhOZx/qZa9qcA7COW8wvNu/ipV6z/IFhytkmKwdiq/V7cp.', '+91 98450 11001', 'Facilities & Operations', 'Facility Administrator', 'Operations Management', 1),
  (2, 1, 2, 'MX-USR-101', 'Ananya Sharma', 'ananya.sharma@maintenix.local', '$2b$12$U7WQ1.499xoHdiS1cGA8meO3pY7FSHKaEEiWOIbr0s9WCSwh7EkBu', '+91 98450 22002', 'Computer Science', 'Assistant Professor', NULL, 1),
  (3, 1, 2, 'MX-USR-102', 'Rohan Verma', 'rohan.verma@maintenix.local', '$2b$12$U7WQ1.499xoHdiS1cGA8meO3pY7FSHKaEEiWOIbr0s9WCSwh7EkBu', '+91 98450 22003', 'BCA Final Year', 'Student Representative', NULL, 1),
  (4, 1, 3, 'MX-STF-201', 'Vikram Patel', 'vikram.patel@maintenix.local', '$2b$12$hO.Jl4JUjeWO9Ii0oxh3ZOhbo/XOPGT0QgLWx0H4yJlu1JIB0eL7C', '+91 98450 33004', 'Maintenance Engineering', 'Senior Technician', 'Electrical & HVAC', 1),
  (5, 1, 3, 'MX-STF-202', 'Meera Nair', 'meera.nair@maintenix.local', '$2b$12$hO.Jl4JUjeWO9Ii0oxh3ZOhbo/XOPGT0QgLWx0H4yJlu1JIB0eL7C', '+91 98450 33005', 'IT & Infrastructure', 'Systems Technician', 'IT Hardware & Networking', 1);

-- 4. Facilities
INSERT INTO facilities (id, organization_id, facility_code, name, facility_type, building, floor, room_number, capacity, description, status)
VALUES
  (1, 1, 'FAC-BLK-A101', 'CS Computer Lab 1', 'Computer Laboratory', 'Academic Block A', '1st Floor', 'A-101', 60, 'Primary undergraduate programming and database lab', 'Active'),
  (2, 1, 'FAC-BLK-A204', 'Seminar Hall B', 'Conference Room', 'Academic Block A', '2nd Floor', 'A-204', 120, 'Audio-visual enabled seminar and presentation hall', 'Active'),
  (3, 1, 'FAC-LIB-001', 'Central Reference Library', 'Library', 'Knowledge Center', 'Ground Floor', 'L-001', 200, 'Main reading hall, digital archive desks, and quiet study zone', 'Active'),
  (4, 1, 'FAC-ADM-010', 'Administration Office', 'Office', 'Admin Block', 'Ground Floor', 'AD-010', 25, 'Records, admissions, and facility coordination office', 'Active'),
  (5, 1, 'FAC-BLK-B102', 'Lecture Room B-102', 'Classroom', 'Academic Block B', '1st Floor', 'B-102', 70, 'Standard smart classroom with ceiling projector', 'Under Maintenance'),
  (6, 1, 'FAC-UTL-002', 'Main Electrical & HVAC Bay', 'Utility Room', 'Service Annex', 'Basement', 'U-002', 4, 'Primary power distribution and chiller control bay', 'Active');

-- 5. Asset Categories
INSERT INTO asset_categories (id, organization_id, name, description)
VALUES
  (1, 1, 'Computing & IT', 'Desktops, laptops, servers, and workstations'),
  (2, 1, 'Audio Visual', 'Projectors, smart boards, PA systems, and displays'),
  (3, 1, 'HVAC & Cooling', 'Split ACs, cassette ACs, chillers, and ventilation fans'),
  (4, 1, 'Office Equipment', 'Printers, scanners, copiers, and shredders'),
  (5, 1, 'Power & Electrical', 'UPS systems, stabilizers, distribution panels, lighting'),
  (6, 1, 'Networking', 'Core switches, Wi-Fi access points, and rack routers');

-- 6. Assets
INSERT INTO assets (id, organization_id, facility_id, category_id, asset_code, name, brand_model, serial_number, description, purchase_date, warranty_expiry, purchase_cost, asset_condition, status)
VALUES
  (1, 1, 1, 1, 'AST-IT-0001', 'Lab Workstation Cluster #01', 'Dell OptiPlex 7010', 'DL7010-99210', 'Instructor workstation and lab control terminal', '2024-06-15', '2027-06-15', 72500.00, 'Good', 'Active'),
  (2, 1, 1, 3, 'AST-AC-0002', 'Lab Split AC Unit 2T', 'Daikin FTKM60', 'DK60-44812', 'High-capacity inverter AC cooling Lab 1', '2023-04-10', '2026-04-10', 64000.00, 'Fair', 'Under Maintenance'),
  (3, 1, 2, 2, 'AST-AV-0003', 'Seminar Ceiling Projector', 'Epson EB-L530U', 'EP530-11820', 'Laser WUXGA projector mounted in Seminar Hall B', '2024-01-20', '2027-01-20', 118000.00, 'Excellent', 'Active'),
  (4, 1, 3, 6, 'AST-NET-0004', 'Library Floor Wi-Fi AP #2', 'Cisco Catalyst 9120AXI', 'CS9120-77431', 'Dual-band enterprise wireless access point', '2024-08-05', '2027-08-05', 42000.00, 'Good', 'Active'),
  (5, 1, 4, 4, 'AST-OFC-0005', 'Admin Multifunction Printer', 'HP LaserJet Pro M428fdw', 'HP428-33019', 'Network duplex printer and document scanner', '2023-11-12', '2025-11-12', 38500.00, 'Good', 'Active'),
  (6, 1, 5, 2, 'AST-AV-0006', 'Classroom B-102 Projector', 'BenQ MH560', 'BQ560-55901', 'Classroom HD projection unit', '2022-09-01', '2025-09-01', 54000.00, 'Poor', 'Under Maintenance'),
  (7, 1, 6, 5, 'AST-PWR-0007', 'Central Online UPS 20kVA', 'APC Smart-UPS VT 20kVA', 'APC20K-88120', 'Backup power supply for Block A labs', '2023-02-18', '2028-02-18', 325000.00, 'Excellent', 'Active'),
  (8, 1, 3, 3, 'AST-AC-0008', 'Library Cassette AC #1', 'Blue Star 3T Cassette', 'BS3T-20911', 'Ceiling cassette cooling unit near reading desks', '2023-05-22', '2026-05-22', 89000.00, 'Good', 'Active');

-- 7. Maintenance Categories
INSERT INTO maintenance_categories (id, organization_id, name, description, default_priority)
VALUES
  (1, 1, 'Electrical', 'Wiring faults, circuit breakers, switches, lighting, UPS issues', 'High'),
  (2, 1, 'Plumbing', 'Leaks, blocked drains, washroom fixtures, water supply', 'Medium'),
  (3, 1, 'Furniture', 'Desks, chairs, whiteboards, doors, locks, cabinets', 'Low'),
  (4, 1, 'Computer and IT', 'Workstations, software, projectors, printers, Wi-Fi and LAN', 'High'),
  (5, 1, 'Air Conditioning', 'AC cooling failure, water dripping, thermostat or ventilation issues', 'Medium'),
  (6, 1, 'Cleaning', 'Deep cleaning, spills, waste disposal, sanitization', 'Low'),
  (7, 1, 'Civil Maintenance', 'Wall seepage, ceiling tiles, flooring, windows, masonry', 'Medium'),
  (8, 1, 'Other', 'General maintenance requests not covered by other categories', 'Medium');

-- 8. Maintenance Requests
INSERT INTO maintenance_requests (id, organization_id, request_number, requester_id, facility_id, asset_id, category_id, title, description, priority, status, resolution_summary, verified_by, resolved_at, closed_at, created_at)
VALUES
  (1, 1, 'REQ-202612-A101', 2, 1, 2, 5, 'AC unit blowing warm air and leaking water in Lab 1', 'The split AC unit near row 3 is blowing ambient air and dripping condensation onto the cable tray.', 'High', 'In Progress', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (2, 1, 'REQ-202612-B202', 3, 5, 6, 4, 'Projector HDMI port not detecting laptop signal', 'During morning lectures, Classroom B-102 projector shows No Signal across HDMI1 and HDMI2 ports.', 'High', 'Assigned', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (3, 1, 'REQ-202612-C303', 2, 3, 4, 4, 'Intermittent Wi-Fi dropouts in Reference Library east wing', 'Students report frequent disconnects near the east study tables every 15-20 minutes.', 'Medium', 'Submitted', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (4, 1, 'REQ-202612-D404', 3, 2, NULL, 1, 'Flickering LED panel lights in Seminar Hall B', 'Two ceiling LED panels on the left aisle flicker continuously when switched on.', 'Medium', 'Approved', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (5, 1, 'REQ-202612-E505', 2, 4, 5, 4, 'Admin network printer paper jam sensor error', 'Tray 2 reports a persistent paper jam error even after clearing rollers.', 'Low', 'Resolved', 'Cleaned pickup rollers and replaced worn feed sensor assembly. Test printed 20 duplex pages cleanly.', NULL, DATE_SUB(NOW(), INTERVAL 6 HOUR), NULL, DATE_SUB(NOW(), INTERVAL 5 DAY)),
  (6, 1, 'REQ-202612-F606', 3, 1, NULL, 3, 'Broken ergonomic chair hydraulic cylinder at Desk 14', 'Chair seat drops suddenly under weight and cannot hold height.', 'Low', 'Closed', 'Replaced gas lift cylinder and tightened base casters.', 1, DATE_SUB(NOW(), INTERVAL 6 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 8 DAY));

-- 9. Maintenance Assignments
INSERT INTO maintenance_assignments (id, request_id, staff_id, assigned_by, instructions, deadline, status, is_current, assigned_at, accepted_at, completed_at)
VALUES
  (1, 1, 4, 1, 'Inspect refrigerant pressure and clear blocked condensate drain line before afternoon lab batch.', DATE_ADD(NOW(), INTERVAL 1 DAY), 'In Progress', 1, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), NULL),
  (2, 2, 5, 1, 'Test wall HDMI plate, keystone coupler, and projector input board.', DATE_ADD(NOW(), INTERVAL 2 DAY), 'Assigned', 1, DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, NULL),
  (3, 5, 5, 1, 'Inspect tray 2 feed mechanism and run diagnostic print test.', DATE_SUB(NOW(), INTERVAL 2 DAY), 'Completed', 1, DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 6 HOUR)),
  (4, 6, 4, 1, 'Replace faulty gas lift cylinder from maintenance store.', DATE_SUB(NOW(), INTERVAL 6 DAY), 'Completed', 1, DATE_SUB(NOW(), INTERVAL 7 DAY), DATE_SUB(NOW(), INTERVAL 7 DAY), DATE_SUB(NOW(), INTERVAL 6 DAY));

-- 10. Maintenance Updates
INSERT INTO maintenance_updates (request_id, user_id, update_type, old_status, new_status, note, is_internal, created_at)
VALUES
  (1, 2, 'Status Change', NULL, 'Submitted', 'Maintenance request submitted by Ananya Sharma.', 0, DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (1, 1, 'Assignment', 'Submitted', 'Assigned', 'Approved and assigned to Vikram Patel.', 0, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (1, 4, 'Status Change', 'Assigned', 'In Progress', 'Started inspection; found clogged drain pipe and low coil airflow.', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (2, 3, 'Status Change', NULL, 'Submitted', 'Maintenance request submitted by Rohan Verma.', 0, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (2, 1, 'Assignment', 'Submitted', 'Assigned', 'Assigned to Meera Nair for projector AV diagnostics.', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (3, 2, 'Status Change', NULL, 'Submitted', 'Maintenance request submitted by Ananya Sharma.', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (4, 3, 'Status Change', NULL, 'Submitted', 'Maintenance request submitted by Rohan Verma.', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (4, 1, 'Status Change', 'Submitted', 'Approved', 'Approved for electrical team scheduling.', 0, DATE_SUB(NOW(), INTERVAL 12 HOUR)),
  (5, 5, 'Status Change', 'In Progress', 'Resolved', 'Cleaned pickup rollers and replaced worn feed sensor assembly. Test printed 20 duplex pages cleanly.', 0, DATE_SUB(NOW(), INTERVAL 6 HOUR)),
  (6, 1, 'Verification', 'Resolved', 'Closed', 'Verified replacement chair operation with lab coordinator. Ticket closed.', 0, DATE_SUB(NOW(), INTERVAL 5 DAY));

-- 11. Preventive Maintenance Schedules
INSERT INTO preventive_maintenance (id, organization_id, schedule_code, title, maintenance_type, facility_id, asset_id, assigned_staff_id, frequency, start_date, next_due_date, last_completed_at, instructions, status, created_by)
VALUES
  (1, 1, 'PM-2026-001', 'Central UPS Battery Load & Thermal Check', 'Electrical Inspection', 6, 7, 4, 'Monthly', DATE_SUB(CURDATE(), INTERVAL 40 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 25 DAY), 'Measure battery bank voltage, check terminal torque, and verify thermal readings.', 'Active', 1),
  (2, 1, 'PM-2026-002', 'Computer Lab AC Filter Cleaning', 'HVAC Servicing', 1, 2, 4, 'Quarterly', DATE_SUB(CURDATE(), INTERVAL 95 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 93 DAY), 'Clean evaporator filters, flush drain pan, and check compressor amps.', 'Active', 1),
  (3, 1, 'PM-2026-003', 'Seminar Hall Projector Lens & Filter Dusting', 'AV Calibration', 2, 3, 5, 'Monthly', DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 28 DAY), 'Clean air intake filter, check lamp hours, and test HDMI/USB-C switcher.', 'Active', 1),
  (4, 1, 'PM-2026-004', 'Library Access Point Firmware & Link Audit', 'Network Audit', 3, 4, 5, 'Half-yearly', DATE_SUB(CURDATE(), INTERVAL 180 DAY), DATE_ADD(CURDATE(), INTERVAL 14 DAY), DATE_SUB(NOW(), INTERVAL 166 DAY), 'Inspect PoE switch port health, channel utilization, and firmware compliance.', 'Active', 1);

-- 12. Notifications
INSERT INTO notifications (user_id, related_request_id, related_pm_id, title, message, type, is_read, created_at)
VALUES
  (1, 3, NULL, 'New Maintenance Request', 'REQ-202612-C303: Intermittent Wi-Fi dropouts in Reference Library east wing', 'request', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (4, 1, NULL, 'Task In Progress Reminder', 'REQ-202612-A101 is due within 24 hours: AC unit blowing warm air in Lab 1', 'assignment', 0, DATE_SUB(NOW(), INTERVAL 12 HOUR)),
  (5, 2, NULL, 'New Task Assigned', 'You have been assigned REQ-202612-B202: Projector HDMI port not detecting laptop signal', 'assignment', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (2, 5, NULL, 'Request Resolved', 'Your request REQ-202612-E505 (Admin network printer paper jam) has been marked Resolved.', 'completion', 0, DATE_SUB(NOW(), INTERVAL 6 HOUR)),
  (4, NULL, 2, 'Overdue Preventive Maintenance', 'PM-2026-002 (Computer Lab AC Filter Cleaning) is overdue.', 'preventive', 0, DATE_SUB(NOW(), INTERVAL 1 DAY));

-- 13. Activity Logs
INSERT INTO activity_logs (user_id, action, module, record_id, details, ip_address, created_at)
VALUES
  (1, 'LOGIN', 'auth', '1', 'Administrator signed in', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (2, 'CREATE_REQUEST', 'maintenance', '1', 'Created maintenance request REQ-202612-A101', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (1, 'ASSIGN_TASK', 'assignments', '1', 'Assigned REQ-202612-A101 to Vikram Patel', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (5, 'RESOLVE_REQUEST', 'maintenance', '5', 'Marked REQ-202612-E505 as Resolved', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 6 HOUR)),
  (1, 'CLOSE_REQUEST', 'maintenance', '6', 'Verified and closed REQ-202612-F606', '127.0.0.1', DATE_SUB(NOW(), INTERVAL 5 DAY));

-- 14. System Settings
INSERT INTO system_settings (organization_id, setting_key, setting_value, setting_group, description)
VALUES
  (1, 'auto_approve_requests', 'false', 'workflow', 'Automatically move submitted requests to Approved state'),
  (1, 'require_admin_verification', 'true', 'workflow', 'Require administrator verification before closing resolved requests'),
  (1, 'preventive_reminder_days', '7', 'notifications', 'Days before due date to flag preventive maintenance as upcoming'),
  (1, 'default_currency', 'INR', 'general', 'Currency code used for asset purchase cost formatting');
