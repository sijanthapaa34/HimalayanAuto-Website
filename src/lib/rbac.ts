// Role-based access control (RBAC). Roles are bundles of permissions,
// enforced at the API layer; the dashboard mirrors these to show/hide UI.

export type Role =
  | 'OWNER'
  | 'MANAGER'
  | 'SALESPERSON'
  | 'INVENTORY_MGR'
  | 'PARTS_MGR';

export type Permission =
  | 'motorcycles.view'
  | 'motorcycles.edit'
  | 'motorcycles.publish'
  | 'motorcycles.delete'
  | 'products.view'
  | 'products.edit'
  | 'products.publish'
  | 'products.delete'
  | 'stock.adjust'
  | 'inquiries.view'
  | 'inquiries.manage'
  | 'content.view'
  | 'content.edit'
  | 'audit.view'
  | 'emails.view'
  | 'staff.view'
  | 'staff.manage'
  | 'cost.view';

const ALL: Permission[] = [
  'motorcycles.view',
  'motorcycles.edit',
  'motorcycles.publish',
  'motorcycles.delete',
  'products.view',
  'products.edit',
  'products.publish',
  'products.delete',
  'stock.adjust',
  'inquiries.view',
  'inquiries.manage',
  'content.view',
  'content.edit',
  'audit.view',
  'emails.view',
  'staff.view',
  'staff.manage',
  'cost.view',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: ALL,
  MANAGER: ALL.filter((p) => p !== 'staff.manage'),
  SALESPERSON: [
    'motorcycles.view',
    'products.view',
    'inquiries.view',
    'inquiries.manage',
  ],
  INVENTORY_MGR: [
    'motorcycles.view',
    'motorcycles.edit',
    'motorcycles.publish',
    'products.view',
    'stock.adjust',
    'cost.view',
  ],
  PARTS_MGR: [
    'products.view',
    'products.edit',
    'products.publish',
    'stock.adjust',
    'inquiries.view',
    'inquiries.manage',
    'cost.view',
  ],
};

export function can(role: string, perm: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as Role];
  if (!perms) return false;
  return perms.includes(perm);
}

export const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  SALESPERSON: 'Salesperson',
  INVENTORY_MGR: 'Inventory Manager',
  PARTS_MGR: 'Parts Manager',
};
