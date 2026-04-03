import api from './client'
import type { HRDocument, LeaveRequest, OffboardingProcess, OnboardingProcess } from '@/types'

export function listOnboarding(orgId: string) {
  return api.get<OnboardingProcess[]>(`/orgs/${orgId}/hr/onboarding`)
}

export function createOnboarding(orgId: string, body: Record<string, unknown>) {
  return api.post<OnboardingProcess>(`/orgs/${orgId}/hr/onboarding`, body)
}

export function updateOnboarding(orgId: string, processId: string, body: Record<string, unknown>) {
  return api.patch<OnboardingProcess>(`/orgs/${orgId}/hr/onboarding/${processId}`, body)
}

export function listOffboarding(orgId: string) {
  return api.get<OffboardingProcess[]>(`/orgs/${orgId}/hr/offboarding`)
}

export function createOffboarding(orgId: string, body: Record<string, unknown>) {
  return api.post<OffboardingProcess>(`/orgs/${orgId}/hr/offboarding`, body)
}

export function updateOffboarding(orgId: string, processId: string, body: Record<string, unknown>) {
  return api.patch<OffboardingProcess>(`/orgs/${orgId}/hr/offboarding/${processId}`, body)
}

export function listLeaveRequests(orgId: string) {
  return api.get<LeaveRequest[]>(`/orgs/${orgId}/hr/leave-requests`)
}

export function createLeaveRequest(orgId: string, body: Record<string, unknown>) {
  return api.post<LeaveRequest>(`/orgs/${orgId}/hr/leave-requests`, body)
}

export function updateLeaveRequest(orgId: string, requestId: string, body: Record<string, unknown>) {
  return api.patch<LeaveRequest>(`/orgs/${orgId}/hr/leave-requests/${requestId}`, body)
}

export function listHRDocuments(orgId: string) {
  return api.get<HRDocument[]>(`/orgs/${orgId}/hr/documents`)
}

export function createHRDocument(orgId: string, body: Record<string, unknown>) {
  return api.post<HRDocument>(`/orgs/${orgId}/hr/documents`, body)
}

export function updateHRDocument(orgId: string, documentId: string, body: Record<string, unknown>) {
  return api.patch<HRDocument>(`/orgs/${orgId}/hr/documents/${documentId}`, body)
}
