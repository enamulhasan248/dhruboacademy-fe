import { request } from '../client'
import type { Id, IsoDate, PermissionKey, TemplateRole, UserStatus } from '../types'
import type { UserDetail } from './admin'

// Menu permissions (W3-32…35, NEW): Super Admin only.

export interface PermissionPerson {
  id: Id
  fullName: string
  email: string
  role: TemplateRole
  status: UserStatus
  lastLoginAt: IsoDate | null
  permissions: PermissionKey[]
  /** Template version last copied to this person. */
  permissionsFrom: number | null
  permissionsChangedAt: IsoDate | null
}
export interface RoleTemplateView {
  role: TemplateRole
  version: number
  keys: PermissionKey[]
  updatedAt: IsoDate
  updatedBy: { fullName: string } | null
  people: { total: number; older: number }
}
export interface AdminAccount {
  id: Id
  fullName: string
  email: string
  status: UserStatus
  lastLoginAt: IsoDate | null
  isSuperAdmin: boolean
  permissions: number
}

export const permissionPeople = (role: TemplateRole) =>
  request<PermissionPerson[]>('/admin/permissions/people', { query: { role } })
export const permissionPerson = (id: Id) =>
  request<PermissionPerson>(`/admin/permissions/people/${id}`)
export const savePersonPermissions = (id: Id, keys: PermissionKey[], reason: string) =>
  request<PermissionPerson>(`/admin/permissions/people/${id}`, {
    method: 'PUT',
    body: { keys, reason },
  })
export const roleTemplates = () => request<RoleTemplateView[]>('/admin/permissions/templates')
export const saveRoleTemplate = (role: TemplateRole, keys: PermissionKey[], reason: string) =>
  request<RoleTemplateView>(`/admin/permissions/templates/${role}`, {
    method: 'PUT',
    body: { keys, reason },
  })
export const copyRoleTemplate = (role: TemplateRole, userIds: Id[]) =>
  request<{ copied: number; version: number }>(`/admin/permissions/templates/${role}/copy`, {
    method: 'POST',
    body: { userIds },
  })
export const adminAccounts = () => request<AdminAccount[]>('/admin/admins')
export const createAdmin = (body: { email: string; fullName: string; sendWelcome: boolean }) =>
  request<{ user: UserDetail; tempPassword: string }>('/admin/admins', { method: 'POST', body })
