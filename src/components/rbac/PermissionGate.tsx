import React from 'react';
import { usePermissions } from '@/hooks/usePermissions';

interface PermissionGateProps {
  permission?: string;
  permissions?: string[];
  requireAll?: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * PermissionGate - Conditionally renders children based on user permissions
 * 
 * Usage:
 * <PermissionGate permission="user_add">
 *   <Button>Add User</Button>
 * </PermissionGate>
 * 
 * <PermissionGate permissions={["user_add", "user_edit"]} requireAll={false}>
 *   <UserForm />
 * </PermissionGate>
 */
export const PermissionGate: React.FC<PermissionGateProps> = ({
  permission,
  permissions,
  requireAll = false,
  fallback = null,
  children,
}) => {
  const { hasPermission, hasAnyPermission, hasAllPermissions, loading } = usePermissions();

  if (loading) return null;

  let hasAccess = false;

  if (permission) {
    hasAccess = hasPermission(permission);
  } else if (permissions && permissions.length > 0) {
    hasAccess = requireAll 
      ? hasAllPermissions(permissions) 
      : hasAnyPermission(permissions);
  } else {
    // No permission specified, allow access
    hasAccess = true;
  }

  if (!hasAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

/**
 * PermissionButton - A button that only renders if user has permission
 */
interface PermissionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  permission: string;
  children: React.ReactNode;
}

export const PermissionButton: React.FC<PermissionButtonProps> = ({
  permission,
  children,
  ...props
}) => {
  const { hasPermission, loading } = usePermissions();

  if (loading || !hasPermission(permission)) return null;

  return <button {...props}>{children}</button>;
};

/**
 * Hook to check menu visibility
 */
export const useMenuPermissions = () => {
  const permissions = usePermissions();

  return {
    // User & Role management
    canViewUsers: permissions.hasPermission('users.view'),
    canViewRoles: permissions.hasPermission('roles.view'),
    // Suppliers & Customers
    canViewSuppliers: permissions.hasPermission('suppliers.view'),
    canViewCustomers: permissions.hasPermission('customers.view'),
    // Products & Categories
    canViewProducts: permissions.hasPermission('products.view'),
    canViewCategories: permissions.hasPermission('categories.view'),
    // PL Stocks & Inventory
    canViewPLStocks: permissions.hasPermission('plstocks.view'),
    canViewStockAdjustments: permissions.hasPermission('inventory.adjust'),
    canViewStockTransfers: permissions.hasPermission('inventory.transfer'),
    canViewInventory: permissions.hasPermission('inventory.view'),
    // POS & Sales
    canViewPOS: permissions.hasPermission('pos.view'),
    canViewSales: permissions.hasAnyPermission(['sales.view_all', 'sales.view_own']),
    canViewCashRegister: permissions.hasPermission('pos.close_register'),
    // Purchases
    canViewPurchases: permissions.hasPermission('purchases.view'),
    // Credit
    canViewCreditSales: permissions.hasPermission('credit_sales.view'),
    // Reports & Expenses
    canViewReports: permissions.hasAnyPermission([
      'reports.view_sales', 'reports.view_purchase', 'reports.view_stock',
      'reports.view_expense', 'reports.view_profit',
    ]),
    canViewExpenses: permissions.hasAnyPermission(['expenses.view_all', 'expenses.view_own']),
    // Accounting
    canViewAccounts: permissions.hasPermission('accounting.view_ledger'),
    // HR
    canViewHR: permissions.hasPermission('hr.view_employees'),
    canViewPayroll: permissions.hasPermission('hr.view_payroll'),
    // Export
    canExport: permissions.hasAnyPermission([
      'reports.export_csv', 'reports.export_excel', 'reports.print', 'reports.export_pdf',
    ]),
    // Settings
    canViewSettings: permissions.hasPermission('settings.view'),
    // Loyalty & M-Pesa
    canViewLoyalty: permissions.hasPermission('loyalty.view'),
    canViewMpesa: permissions.hasPermission('mpesa.view'),
    // Utilities
    canViewUtilities: permissions.hasPermission('utilities.audit_log'),
    // Dashboard
    canViewDashboard: permissions.hasPermission('dashboard.view'),
    ...permissions,
  };
};

export default PermissionGate;
