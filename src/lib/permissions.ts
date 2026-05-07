// ============================================================
// Structured RBAC Permission System for POS
// Permissions use module.action format aligned with actual POS modules
// ============================================================

export interface PermissionItem {
  key: string;
  label: string;
  description?: string;
}

export interface PermissionGroup {
  key: string;
  label: string;
  permissions: PermissionItem[];
}

// ============================================================
// Master Permission Groups — aligned with actual POS modules
// ============================================================
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    key: 'dashboard',
    label: 'DASHBOARD',
    permissions: [
      { key: 'dashboard.view', label: 'View Dashboard', description: 'Access main dashboard & KPIs' },
      { key: 'dashboard.export', label: 'Export Dashboard Data' },
    ],
  },
  {
    key: 'pos',
    label: 'POS / CASHIER',
    permissions: [
      { key: 'pos.view', label: 'Access POS Screen' },
      { key: 'pos.create_sale', label: 'Create Sale' },
      { key: 'pos.edit_sale', label: 'Edit Sale' },
      { key: 'pos.delete_sale', label: 'Delete Sale' },
      { key: 'pos.edit_price', label: 'Edit Price on POS' },
      { key: 'pos.edit_discount', label: 'Edit Discount on POS' },
      { key: 'pos.process_payment', label: 'Process Payment' },
      { key: 'pos.print_receipt', label: 'Print Receipt' },
      { key: 'pos.hold_bill', label: 'Hold / Unhold Bill' },
      { key: 'pos.process_return', label: 'Process Return' },
      { key: 'pos.credit_sale', label: 'Create Credit Sale' },
      { key: 'pos.close_register', label: 'Close Cash Register' },
      { key: 'pos.eod_submit', label: 'Submit EOD' },
    ],
  },
  {
    key: 'products',
    label: 'PRODUCTS / CATALOGUE',
    permissions: [
      { key: 'products.view', label: 'View Products' },
      { key: 'products.create', label: 'Create Product' },
      { key: 'products.edit', label: 'Edit Product' },
      { key: 'products.delete', label: 'Delete Product' },
      { key: 'products.view_cost', label: 'View Purchase / Cost Price' },
      { key: 'products.edit_cost', label: 'Edit Cost Price' },
      { key: 'products.import', label: 'Import Products' },
      { key: 'products.export', label: 'Export Products' },
    ],
  },
  {
    key: 'categories',
    label: 'CATEGORIES',
    permissions: [
      { key: 'categories.view', label: 'View Categories' },
      { key: 'categories.create', label: 'Create Category' },
      { key: 'categories.edit', label: 'Edit Category' },
      { key: 'categories.delete', label: 'Delete Category' },
    ],
  },
  {
    key: 'inventory',
    label: 'INVENTORY / STOCK',
    permissions: [
      { key: 'inventory.view', label: 'View Inventory' },
      { key: 'inventory.adjust', label: 'Adjust Stock' },
      { key: 'inventory.transfer', label: 'Transfer Stock' },
      { key: 'inventory.view_movements', label: 'View Stock Movements' },
      { key: 'inventory.opening_stock', label: 'Add Opening Stock' },
      { key: 'inventory.export', label: 'Export Stock Data' },
    ],
  },
  {
    key: 'plstocks',
    label: 'PL STOCKS / DOCUMENTS',
    permissions: [
      { key: 'plstocks.view', label: 'View Documents' },
      { key: 'plstocks.create_grn', label: 'Create GRN' },
      { key: 'plstocks.create_grt', label: 'Create GRT' },
      { key: 'plstocks.create_order', label: 'Create Purchase Order' },
      { key: 'plstocks.edit', label: 'Edit Document' },
      { key: 'plstocks.delete', label: 'Delete Document' },
      { key: 'plstocks.approve', label: 'Approve Document' },
      { key: 'plstocks.reprint', label: 'Reprint Document' },
      { key: 'plstocks.price_change', label: 'Change Prices' },
    ],
  },
  {
    key: 'purchases',
    label: 'PURCHASES / SUPPLIERS',
    permissions: [
      { key: 'purchases.view', label: 'View Purchases' },
      { key: 'purchases.create_po', label: 'Create Purchase Order' },
      { key: 'purchases.approve_po', label: 'Approve Purchase Order' },
      { key: 'purchases.receive_stock', label: 'Receive Stock (GRN)' },
      { key: 'purchases.create_payment', label: 'Create Supplier Payment' },
      { key: 'purchases.approve_payment', label: 'Approve Supplier Payment' },
      { key: 'purchases.view_ledger', label: 'View Supplier Ledger' },
      { key: 'purchases.export', label: 'Export Purchase Reports' },
    ],
  },
  {
    key: 'suppliers',
    label: 'SUPPLIER MANAGEMENT',
    permissions: [
      { key: 'suppliers.view', label: 'View Suppliers' },
      { key: 'suppliers.create', label: 'Create Supplier' },
      { key: 'suppliers.edit', label: 'Edit Supplier' },
      { key: 'suppliers.delete', label: 'Delete Supplier' },
    ],
  },
  {
    key: 'customers',
    label: 'CUSTOMER MANAGEMENT',
    permissions: [
      { key: 'customers.view', label: 'View Customers' },
      { key: 'customers.create', label: 'Create Customer' },
      { key: 'customers.edit', label: 'Edit Customer' },
      { key: 'customers.delete', label: 'Delete Customer' },
    ],
  },
  {
    key: 'credit_sales',
    label: 'CREDIT SALES / RECEIVABLES',
    permissions: [
      { key: 'credit_sales.view', label: 'View Credit Sales' },
      { key: 'credit_sales.create', label: 'Create Credit Sale' },
      { key: 'credit_sales.receive_payment', label: 'Receive Payment' },
      { key: 'credit_sales.approve_limit', label: 'Override Credit Limit' },
      { key: 'credit_sales.export', label: 'Export Credit Data' },
    ],
  },
  {
    key: 'sales',
    label: 'SALES MANAGEMENT',
    permissions: [
      { key: 'sales.view_all', label: 'View All Sales' },
      { key: 'sales.view_own', label: 'View Own Sales' },
      { key: 'sales.edit', label: 'Edit Sale' },
      { key: 'sales.delete', label: 'Delete Sale' },
      { key: 'sales.refund', label: 'Process Refund' },
      { key: 'sales.reprint', label: 'Reprint Receipt' },
      { key: 'sales.export', label: 'Export Sales Data' },
    ],
  },
  {
    key: 'expenses',
    label: 'EXPENSES',
    permissions: [
      { key: 'expenses.view_all', label: 'View All Expenses' },
      { key: 'expenses.view_own', label: 'View Own Expenses' },
      { key: 'expenses.create', label: 'Create Expense' },
      { key: 'expenses.edit', label: 'Edit Expense' },
      { key: 'expenses.delete', label: 'Delete Expense' },
      { key: 'expenses.approve', label: 'Approve Expense' },
    ],
  },
  {
    key: 'reports',
    label: 'REPORTS / ANALYTICS',
    permissions: [
      { key: 'reports.view_sales', label: 'View Sales Reports' },
      { key: 'reports.view_purchase', label: 'View Purchase Reports' },
      { key: 'reports.view_stock', label: 'View Stock Reports' },
      { key: 'reports.view_expense', label: 'View Expense Reports' },
      { key: 'reports.view_profit', label: 'View Profit & Loss Reports' },
      { key: 'reports.view_supplier', label: 'View Supplier Reports' },
      { key: 'reports.view_customer', label: 'View Customer Reports' },
      { key: 'reports.export_csv', label: 'Export to CSV' },
      { key: 'reports.export_excel', label: 'Export to Excel' },
      { key: 'reports.export_pdf', label: 'Export to PDF' },
      { key: 'reports.print', label: 'Print Reports' },
    ],
  },
  {
    key: 'hr',
    label: 'HR & PAYROLL',
    permissions: [
      { key: 'hr.view_employees', label: 'View Employees' },
      { key: 'hr.create_employee', label: 'Add Employee' },
      { key: 'hr.edit_employee', label: 'Edit Employee' },
      { key: 'hr.delete_employee', label: 'Delete Employee' },
      { key: 'hr.view_payroll', label: 'View Payroll' },
      { key: 'hr.process_payroll', label: 'Process Payroll' },
      { key: 'hr.allocate_salary', label: 'Allocate Salary' },
      { key: 'hr.view_attendance', label: 'View Attendance' },
      { key: 'hr.manage_advances', label: 'Manage Advances' },
      { key: 'hr.export', label: 'Export HR Reports' },
    ],
  },
  {
    key: 'accounting',
    label: 'ACCOUNTING / LEDGER',
    permissions: [
      { key: 'accounting.view_ledger', label: 'View General Ledger' },
      { key: 'accounting.create_entry', label: 'Create Journal Entry' },
      { key: 'accounting.edit_entry', label: 'Edit Journal Entry' },
      { key: 'accounting.delete_entry', label: 'Delete Journal Entry' },
      { key: 'accounting.view_payables', label: 'View Accounts Payable' },
      { key: 'accounting.view_receivables', label: 'View Accounts Receivable' },
      { key: 'accounting.manage_payments', label: 'Manage Supplier Payments' },
      { key: 'accounting.manage_customer_payments', label: 'Manage Customer Payments' },
      { key: 'accounting.view_reports', label: 'View Financial Reports' },
      { key: 'accounting.export', label: 'Export Accounting Data' },
    ],
  },
  {
    key: 'settings',
    label: 'SETTINGS / COMPANY SETUP',
    permissions: [
      { key: 'settings.view', label: 'View Settings' },
      { key: 'settings.modify', label: 'Modify Settings' },
      { key: 'settings.mpesa', label: 'Manage M-Pesa Settings' },
      { key: 'settings.kra', label: 'Manage KRA Integration' },
    ],
  },
  {
    key: 'users',
    label: 'USER MANAGEMENT',
    permissions: [
      { key: 'users.view', label: 'View Users' },
      { key: 'users.create', label: 'Create User' },
      { key: 'users.edit', label: 'Edit User' },
      { key: 'users.delete', label: 'Delete User' },
      { key: 'users.assign_role', label: 'Assign Roles' },
      { key: 'users.manage_permissions', label: 'Manage Permissions' },
      { key: 'users.reset_password', label: 'Reset Password' },
    ],
  },
  {
    key: 'roles',
    label: 'ROLE MANAGEMENT',
    permissions: [
      { key: 'roles.view', label: 'View Roles' },
      { key: 'roles.create', label: 'Create Role' },
      { key: 'roles.edit', label: 'Edit Role' },
      { key: 'roles.delete', label: 'Delete Role' },
    ],
  },
  {
    key: 'reprint',
    label: 'REPRINT DOCUMENTS',
    permissions: [
      { key: 'reprint.receipts', label: 'Reprint Receipts' },
      { key: 'reprint.invoices', label: 'Reprint Invoices' },
      { key: 'reprint.grn', label: 'Reprint GRN' },
      { key: 'reprint.po', label: 'Reprint Purchase Orders' },
    ],
  },
  {
    key: 'loyalty',
    label: 'LOYALTY PROGRAMME',
    permissions: [
      { key: 'loyalty.view', label: 'View Loyalty Members' },
      { key: 'loyalty.manage', label: 'Manage Loyalty Programme' },
      { key: 'loyalty.redeem', label: 'Redeem Points' },
    ],
  },
  {
    key: 'mpesa',
    label: 'M-PESA CENTER',
    permissions: [
      { key: 'mpesa.view', label: 'View M-Pesa Transactions' },
      { key: 'mpesa.reconcile', label: 'Reconcile Payments' },
      { key: 'mpesa.export', label: 'Export M-Pesa Data' },
    ],
  },
  {
    key: 'utilities',
    label: 'UTILITIES',
    permissions: [
      { key: 'utilities.backup', label: 'Backup & Restore' },
      { key: 'utilities.import_export', label: 'Import / Export Data' },
      { key: 'utilities.audit_log', label: 'View Audit Logs' },
      { key: 'utilities.diagnostics', label: 'System Diagnostics' },
    ],
  },
];

// ============================================================
// Flatten all permissions for easy access
// ============================================================
export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap(group =>
  group.permissions.map(p => ({ ...p, group: group.key, groupLabel: group.label }))
);

export const ALL_PERMISSION_KEYS = ALL_PERMISSIONS.map(p => p.key);

// ============================================================
// Legacy permission key mapping (old key → new key)
// Ensures backward compatibility during migration
// ============================================================
export const LEGACY_KEY_MAP: Record<string, string> = {
  // User management
  user_view: 'users.view',
  user_add: 'users.create',
  user_edit: 'users.edit',
  user_delete: 'users.delete',
  // Role management
  role_view: 'roles.view',
  role_add: 'roles.create',
  role_edit: 'roles.edit',
  role_delete: 'roles.delete',
  // Supplier
  supplier_view_all: 'suppliers.view',
  supplier_view_own: 'suppliers.view',
  supplier_add: 'suppliers.create',
  supplier_edit: 'suppliers.edit',
  supplier_delete: 'suppliers.delete',
  // Customer
  customer_view_all: 'customers.view',
  customer_view_own: 'customers.view',
  customer_add: 'customers.create',
  customer_edit: 'customers.edit',
  customer_delete: 'customers.delete',
  // Product
  product_view: 'products.view',
  product_add: 'products.create',
  product_edit: 'products.edit',
  product_delete: 'products.delete',
  product_view_purchase_price: 'products.view_cost',
  product_add_opening_stock: 'inventory.opening_stock',
  // PL Stocks
  pl_stocks_view_all: 'plstocks.view',
  pl_stocks_view_own: 'plstocks.view',
  pl_stocks_create_grn: 'plstocks.create_grn',
  pl_stocks_create_grt: 'plstocks.create_grt',
  pl_stocks_create_order: 'plstocks.create_order',
  pl_stocks_edit_document: 'plstocks.edit',
  pl_stocks_delete_document: 'plstocks.delete',
  pl_stocks_reprint: 'plstocks.reprint',
  // Stock adjustments
  stock_adj_view_all: 'inventory.view',
  stock_adj_view_own: 'inventory.view',
  stock_adj_add: 'inventory.adjust',
  stock_adj_edit: 'inventory.adjust',
  stock_adj_delete: 'inventory.adjust',
  // Stock transfers
  stock_transfer_view_all: 'inventory.transfer',
  stock_transfer_view_own: 'inventory.transfer',
  stock_transfer_add: 'inventory.transfer',
  // POS
  pos_view_sales: 'pos.view',
  pos_add_sale: 'pos.create_sale',
  pos_edit_sale: 'pos.edit_sale',
  pos_delete_sale: 'pos.delete_sale',
  pos_edit_price: 'pos.edit_price',
  pos_edit_discount: 'pos.edit_discount',
  pos_add_edit_payment: 'pos.process_payment',
  pos_print_invoice: 'pos.print_receipt',
  // Sales
  sell_view_all: 'sales.view_all',
  sell_view_own: 'sales.view_own',
  sell_add: 'pos.create_sale',
  sell_update: 'sales.edit',
  sell_delete: 'sales.delete',
  sell_access_all_returns: 'sales.refund',
  sell_access_own_returns: 'pos.process_return',
  // Cash register
  cash_reg_view: 'pos.view',
  cash_reg_close: 'pos.close_register',
  // Category
  category_view: 'categories.view',
  category_add: 'categories.create',
  category_edit: 'categories.edit',
  category_delete: 'categories.delete',
  // Reports
  reports_view_purchase: 'reports.view_purchase',
  reports_view_sales: 'reports.view_sales',
  reports_view_supplier_customer: 'reports.view_supplier',
  reports_view_expense: 'reports.view_expense',
  reports_view_profit_loss: 'reports.view_profit',
  reports_view_stock: 'reports.view_stock',
  reports_view_stock_value: 'reports.view_stock',
  // Expense
  expense_access_all: 'expenses.view_all',
  expense_view_own: 'expenses.view_own',
  expense_add: 'expenses.create',
  expense_edit: 'expenses.edit',
  expense_delete: 'expenses.delete',
  // Account
  account_access: 'accounting.view_ledger',
  account_edit_transactions: 'accounting.edit_entry',
  account_delete_transactions: 'accounting.delete_entry',
  account_view_reports: 'accounting.view_reports',
  // Others / Export
  others_view_export_csv: 'reports.export_csv',
  others_view_export_excel: 'reports.export_excel',
  others_view_export_print: 'reports.print',
  others_view_export_pdf: 'reports.export_pdf',
};

// ============================================================
// Default Role Permissions
// ============================================================
export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  // Full access roles
  owner: [...ALL_PERMISSION_KEYS],
  super_admin: [...ALL_PERMISSION_KEYS],
  admin: [...ALL_PERMISSION_KEYS],

  // Manager: everything except user deletion, settings, and accounting deletion
  manager: ALL_PERMISSION_KEYS.filter(k =>
    !k.startsWith('settings.') &&
    k !== 'users.delete' &&
    k !== 'accounting.delete_entry'
  ),

  // Supervisor: POS + basic inventory + reports
  supervisor: [
    'dashboard.view',
    'pos.view', 'pos.create_sale', 'pos.edit_sale', 'pos.process_payment',
    'pos.print_receipt', 'pos.hold_bill', 'pos.process_return', 'pos.credit_sale',
    'pos.close_register', 'pos.eod_submit',
    'products.view',
    'categories.view',
    'inventory.view', 'inventory.adjust',
    'sales.view_all', 'sales.reprint',
    'expenses.view_own', 'expenses.create',
    'reports.view_sales',
    'reports.print',
    'credit_sales.view', 'credit_sales.receive_payment',
  ],

  // Cashier: minimal POS-only permissions
  cashier: [
    'pos.view', 'pos.create_sale', 'pos.process_payment', 'pos.print_receipt',
    'pos.hold_bill', 'pos.credit_sale', 'pos.eod_submit',
    'products.view',
    'customers.create',
    'sales.view_own',
    'expenses.view_own', 'expenses.create',
    'loyalty.redeem',
  ],

  // Accountant: financial access
  accountant: [
    'dashboard.view', 'dashboard.export',
    'accounting.view_ledger', 'accounting.create_entry', 'accounting.edit_entry',
    'accounting.view_payables', 'accounting.view_receivables',
    'accounting.manage_payments', 'accounting.manage_customer_payments',
    'accounting.view_reports', 'accounting.export',
    'purchases.view', 'purchases.create_payment', 'purchases.approve_payment', 'purchases.view_ledger',
    'suppliers.view',
    'customers.view',
    'credit_sales.view', 'credit_sales.receive_payment', 'credit_sales.export',
    'expenses.view_all', 'expenses.create', 'expenses.edit', 'expenses.approve',
    'reports.view_sales', 'reports.view_purchase', 'reports.view_expense',
    'reports.view_profit', 'reports.view_supplier', 'reports.view_customer',
    'reports.export_csv', 'reports.export_excel', 'reports.export_pdf', 'reports.print',
  ],

  // Storekeeper / Inventory Manager: stock-focused
  storekeeper: [
    'dashboard.view',
    'products.view', 'products.create', 'products.edit', 'products.view_cost',
    'products.import', 'products.export',
    'categories.view',
    'inventory.view', 'inventory.adjust', 'inventory.transfer',
    'inventory.view_movements', 'inventory.opening_stock', 'inventory.export',
    'plstocks.view', 'plstocks.create_grn', 'plstocks.create_grt',
    'plstocks.create_order', 'plstocks.edit', 'plstocks.reprint',
    'purchases.view', 'purchases.receive_stock',
    'suppliers.view',
    'reports.view_stock', 'reports.print',
  ],

  // HR Manager
  hr_manager: [
    'dashboard.view',
    'hr.view_employees', 'hr.create_employee', 'hr.edit_employee', 'hr.delete_employee',
    'hr.view_payroll', 'hr.process_payroll', 'hr.allocate_salary',
    'hr.view_attendance', 'hr.manage_advances', 'hr.export',
    'reports.print',
  ],

  // Viewer: read-only
  viewer: [
    'dashboard.view',
    'products.view',
    'categories.view',
    'inventory.view',
    'sales.view_all',
    'expenses.view_all',
    'reports.view_sales', 'reports.view_purchase', 'reports.view_stock',
    'reports.view_expense', 'reports.view_profit',
    'suppliers.view',
    'customers.view',
    'credit_sales.view',
    'purchases.view',
    'accounting.view_ledger', 'accounting.view_reports',
  ],
};

// ============================================================
// Permission check helpers
// ============================================================

/**
 * Resolves a permission key — supports both new (module.action) and legacy keys
 */
export const resolvePermissionKey = (key: string): string => {
  return LEGACY_KEY_MAP[key] || key;
};

export const hasPermission = (userPermissions: string[], permissionKey: string): boolean => {
  const resolved = resolvePermissionKey(permissionKey);
  return userPermissions.includes(resolved) || userPermissions.includes(permissionKey);
};

export const hasAnyPermission = (userPermissions: string[], permissionKeys: string[]): boolean => {
  return permissionKeys.some(key => hasPermission(userPermissions, key));
};

export const hasAllPermissions = (userPermissions: string[], permissionKeys: string[]): boolean => {
  return permissionKeys.every(key => hasPermission(userPermissions, key));
};

// ============================================================
// Group utilities
// ============================================================
export const getPermissionsByGroup = (groupKey: string): PermissionItem[] => {
  return PERMISSION_GROUPS.find(g => g.key === groupKey)?.permissions || [];
};

export const toggleGroupSelectAll = (
  currentPermissions: string[],
  groupKey: string,
  selectAll: boolean
): string[] => {
  const groupPermissions = getPermissionsByGroup(groupKey).map(p => p.key);
  if (selectAll) {
    return [...new Set([...currentPermissions, ...groupPermissions])];
  } else {
    return currentPermissions.filter(p => !groupPermissions.includes(p));
  }
};

export const isGroupFullySelected = (userPermissions: string[], groupKey: string): boolean => {
  const groupPermissions = getPermissionsByGroup(groupKey).map(p => p.key);
  return groupPermissions.every(p => userPermissions.includes(p));
};

export const isGroupPartiallySelected = (userPermissions: string[], groupKey: string): boolean => {
  const groupPermissions = getPermissionsByGroup(groupKey).map(p => p.key);
  const selected = groupPermissions.filter(p => userPermissions.includes(p));
  return selected.length > 0 && selected.length < groupPermissions.length;
};
