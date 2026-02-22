import { UserRole, Permission, ROLE_PERMISSIONS } from '@/types'

// Minimal user interface for permission checks
interface UserWithRole {
  role?: UserRole | null
}

/**
 * Check if a user role has a specific permission
 *
 * @param role - User role to check
 * @param permission - Permission to verify
 * @returns true if role has the permission
 *
 * @example
 * ```ts
 * if (hasPermission(user.role, 'students:delete')) {
 *   // Show delete button
 * }
 * ```
 */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

/**
 * Check if a user role has ANY of the specified permissions
 * Returns true if at least one permission matches
 *
 * @param role - User role to check
 * @param permissions - Array of permissions to verify
 * @returns true if role has at least one permission
 *
 * @example
 * ```ts
 * if (hasAnyPermission(user.role, ['students:edit', 'students:view'])) {
 *   // User can edit OR view students
 * }
 * ```
 */
export function hasAnyPermission(role: UserRole, permissions: Permission[]): boolean {
  return permissions?.some((permission) => hasPermission(role, permission))
}

/**
 * Check if a user role has ALL of the specified permissions
 * Returns true only if all permissions match
 *
 * @param role - User role to check
 * @param permissions - Array of permissions to verify
 * @returns true if role has all permissions
 *
 * @example
 * ```ts
 * if (hasAllPermissions(user.role, ['payments:create', 'payments:view'])) {
 *   // User can both create AND view payments
 * }
 * ```
 */
export function hasAllPermissions(role: UserRole, permissions: Permission[]): boolean {
  return permissions?.every((permission) => hasPermission(role, permission))
}

/**
 * Get all permissions for a specific role
 *
 * @param role - User role
 * @returns Array of all permissions for that role
 *
 * @example
 * ```ts
 * const adminPerms = getRolePermissions('admin')
 * console.log(adminPerms) // ['students:create', 'students:edit', ...]
 * ```
 */
export function getRolePermissions(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role]
}

/**
 * Check if user is admin
 *
 * @param user - User object with role property
 * @returns true if user role is 'admin'
 *
 * @example
 * ```ts
 * if (isAdmin(user)) {
 *   // Show admin panel
 * }
 * ```
 */
export function isAdmin(user: UserWithRole | null | undefined): boolean {
  if (!user || !user.role) {
    return false
  }
  return user.role === 'admin'
}

/**
 * Check if user is teacher (NOT including admin)
 * Use isTeacherOrAbove() if you want to include admin
 *
 * @param user - User object with role property
 * @returns true if user role is exactly 'teacher'
 *
 * @example
 * ```ts
 * if (isTeacher(user)) {
 *   // Show features for teachers only (not admins)
 * }
 * ```
 */
export function isTeacher(user: UserWithRole | null | undefined): boolean {
  if (!user || !user.role) {
    return false
  }
  return user.role === 'teacher'
}

/**
 * Check if user role is teacher OR admin
 * Use this for features accessible by both teachers and admins
 *
 * @param role - User role to check
 * @returns true if role is 'teacher' or 'admin'
 *
 * @example
 * ```ts
 * if (isTeacherOrAbove(user.role)) {
 *   // Show groups management (accessible by teachers and admins)
 * }
 * ```
 */
export function isTeacherOrAbove(role: UserRole): boolean {
  return role === 'teacher' || role === 'admin'
}

/**
 * Check if user is parent
 *
 * @param user - User object with role property
 * @returns true if user role is 'parent'
 *
 * @example
 * ```ts
 * if (isParent(user)) {
 *   // Show "My Children" page
 * }
 * ```
 */
export function isParent(user: UserWithRole | null | undefined): boolean {
  if (!user || !user.role) {
    return false
  }
  return user.role === 'parent'
}

/**
 * Get localized display name for user role
 *
 * @param role - User role
 * @returns Bulgarian display name for the role
 *
 * @example
 * ```tsx
 * <Badge>{getRoleDisplayName(user.role)}</Badge>
 * // Renders: "Администратор", "Учител", or "Родител"
 * ```
 */
export function getRoleDisplayName(role: string | null | undefined): string {
  if (!role) {
    return ''
  }

  const roleNames: Record<string, string> = {
    admin: 'Администратор',
    teacher: 'Учител',
    parent: 'Родител',
  }

  return roleNames[role] || 'Unknown'
}

/**
 * Get DaisyUI badge class for role badge styling
 *
 * @param role - User role
 * @returns DaisyUI badge class name
 *
 * @example
 * ```tsx
 * <span className={`badge ${getRoleBadgeColor(user.role)}`}>
 *   {getRoleDisplayName(user.role)}
 * </span>
 * ```
 */
export function getRoleBadgeColor(role: string): string {
  const colors: Record<string, string> = {
    admin: 'badge-error', // Red
    teacher: 'badge-primary', // Blue
    parent: 'badge-success', // Green
  }
  return colors[role] || 'badge-ghost'
}

/**
 * Check if user can access a specific route based on their role
 *
 * @param route - Route path to check
 * @param user - User object with role property
 * @returns true if user can access the route
 *
 * @example
 * ```tsx
 * if (canAccessRoute('/admin', user)) {
 *   // Allow access to admin panel
 * }
 * ```
 */
export function canAccessRoute(route: string, user: UserWithRole | null | undefined): boolean {
  if (!user || !user.role) {
    return false
  }

  // Everyone can access dashboard
  if (route === '/') {
    return true
  }

  const role = user.role

  // Admin can access all routes
  if (role === 'admin') {
    return true
  }

  // Define route access by role
  const roleRoutes: Record<string, string[]> = {
    teacher: ['/students', '/groups', '/payments', '/attendance', '/homework', '/events'],
    parent: ['/my-children', '/payments'],
  }

  const allowedRoutes = roleRoutes[role] || []

  return allowedRoutes.includes(route)
}
