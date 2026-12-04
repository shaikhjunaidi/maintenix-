const { body, param } = require('express-validator');

const idParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid resource identifier.'),
];

const organizationValidator = [
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Organization name is required (2-150 chars).'),
  body('type')
    .isIn(['College', 'University', 'Office', 'Corporate Company', 'Commercial Building', 'Other'])
    .withMessage('Invalid organization type.'),
  body('email').optional({ checkFalsy: true }).trim().isEmail().withMessage('Invalid organization email.'),
  body('website').optional({ checkFalsy: true }).trim().isURL().withMessage('Invalid website URL.'),
];

const categoryValidator = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Category name must be 2-100 characters.'),
  body('description').optional({ nullable: true, checkFalsy: true }).trim().isLength({ max: 255 }),
  body('defaultPriority')
    .optional({ checkFalsy: true })
    .isIn(['Low', 'Medium', 'High', 'Critical'])
    .withMessage('Invalid priority level.'),
];

const createUserValidator = [
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name is required (2-120 chars).'),
  body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters.')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one letter and one number.'),
  body('role').isIn(['admin', 'employee', 'staff']).withMessage('Role must be admin, employee, or staff.'),
];

const updateUserValidator = [
  ...idParamValidator,
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name is required.'),
  body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
  body('role').optional().isIn(['admin', 'employee', 'staff']).withMessage('Invalid role.'),
  body('password')
    .optional({ checkFalsy: true })
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters.'),
];

const userStatusValidator = [
  ...idParamValidator,
  body('isActive').isBoolean().withMessage('isActive must be a boolean.'),
];

const facilityValidator = [
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Facility name is required.'),
  body('facilityType').trim().isLength({ min: 2, max: 80 }).withMessage('Facility type is required.'),
  body('building').trim().isLength({ min: 1, max: 100 }).withMessage('Building is required.'),
  body('floor').trim().isLength({ min: 1, max: 50 }).withMessage('Floor is required.'),
  body('status')
    .optional({ checkFalsy: true })
    .isIn(['Active', 'Under Maintenance', 'Inactive'])
    .withMessage('Invalid facility status.'),
  body('capacity').optional({ nullable: true, checkFalsy: true }).isInt({ min: 0 }),
];

const assetValidator = [
  body('name').trim().isLength({ min: 2, max: 150 }).withMessage('Asset name is required.'),
  body('facilityId').isInt({ min: 1 }).withMessage('Valid facility is required.'),
  body('categoryId').isInt({ min: 1 }).withMessage('Valid asset category is required.'),
  body('assetCondition')
    .optional({ checkFalsy: true })
    .isIn(['Excellent', 'Good', 'Fair', 'Poor', 'Damaged'])
    .withMessage('Invalid asset condition.'),
  body('status')
    .optional({ checkFalsy: true })
    .isIn(['Active', 'Under Maintenance', 'Inactive', 'Retired'])
    .withMessage('Invalid asset status.'),
  body('purchaseCost').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }),
];

const createRequestValidator = [
  body('title').trim().isLength({ min: 4, max: 180 }).withMessage('Request title must be 4-180 characters.'),
  body('categoryId').isInt({ min: 1 }).withMessage('Maintenance category is required.'),
  body('facilityId').isInt({ min: 1 }).withMessage('Facility is required.'),
  body('assetId').optional({ nullable: true, checkFalsy: true }).isInt({ min: 1 }),
  body('description').trim().isLength({ min: 10, max: 3000 }).withMessage('Description must be at least 10 characters.'),
  body('priority')
    .optional({ checkFalsy: true })
    .isIn(['Low', 'Medium', 'High', 'Critical'])
    .withMessage('Invalid priority.'),
];

const statusUpdateValidator = [
  ...idParamValidator,
  body('status')
    .isIn(['Submitted', 'Approved', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'Rejected', 'Reopened'])
    .withMessage('Invalid maintenance request status.'),
];

const commentValidator = [
  ...idParamValidator,
  body('note').trim().isLength({ min: 2, max: 2000 }).withMessage('Comment or note cannot be empty.'),
];

const assignmentValidator = [
  body('requestId').isInt({ min: 1 }).withMessage('Maintenance request is required.'),
  body('staffId').isInt({ min: 1 }).withMessage('Maintenance staff member is required.'),
  body('deadline').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Invalid deadline date/time.'),
];

const preventiveValidator = [
  body('title').trim().isLength({ min: 3, max: 180 }).withMessage('Schedule title is required.'),
  body('maintenanceType').trim().isLength({ min: 2, max: 100 }).withMessage('Maintenance type is required.'),
  body('frequency')
    .isIn(['Weekly', 'Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'Custom'])
    .withMessage('Invalid recurring frequency.'),
  body('startDate').optional({ checkFalsy: true }).isISO8601().withMessage('Valid start date is required.'),
];

module.exports = {
  idParamValidator,
  organizationValidator,
  categoryValidator,
  createUserValidator,
  updateUserValidator,
  userStatusValidator,
  facilityValidator,
  assetValidator,
  createRequestValidator,
  statusUpdateValidator,
  commentValidator,
  assignmentValidator,
  preventiveValidator,
};
