import api from './client'

export interface Permission {
  codename: string
  description: string
  category: string
}

export interface RolePermissions {
  role: string
  permissions: string[]
}

export function listAllPermissions() {
  return api.get<Permission[]>('/roles/permissions')
}

export function listPermissionCategories() {
  return api.get<string[]>('/roles/permissions/categories')
}

export function listPermissionsByCategory() {
  return api.get<Record<string, Permission[]>>('/roles/permissions/by-category')
}

export function getRolePermissions(role: string) {
  return api.get<RolePermissions>(`/roles/${role}/permissions`)
}

export function getOrgRolePermissions(orgId: string) {
  return api.get<RolePermissions[]>(`/roles/org/${orgId}/permissions`)
}

export function updateRolePermissions(orgId: string, role: string, permissions: string[]) {
  return api.put<RolePermissions>(`/roles/org/${orgId}/role/${role}/permissions`, {
    role,
    permissions,
  })
}

export function resetRolePermissions(orgId: string, role: string) {
  return api.post<RolePermissions>(`/roles/org/${orgId}/role/${role}/reset`)
}

export function resetAllRolesPermissions(orgId: string) {
  return api.post<{ status: string; message: string }>(`/roles/org/${orgId}/reset-all`)
}
