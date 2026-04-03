import api from './client'
import type { OrgRole, User } from '../types'

export function listUsers(orgId: string) {
  return api.get<User[]>(`/orgs/${orgId}/users`)
}

export function updateUserRole(orgId: string, userId: string, role: OrgRole) {
  return api.patch<User>(`/orgs/${orgId}/users/${userId}/role`, { role })
}
