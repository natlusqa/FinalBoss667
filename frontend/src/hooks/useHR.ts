import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createHRDocument,
  createLeaveRequest,
  createOffboarding,
  createOnboarding,
  listHRDocuments,
  listLeaveRequests,
  listOffboarding,
  listOnboarding,
  updateHRDocument,
  updateLeaveRequest,
  updateOffboarding,
  updateOnboarding,
} from '@/api/hr'
import type { HRDocument, LeaveRequest, OffboardingProcess, OnboardingProcess } from '@/types'
import { queryKeys } from '@/lib/queryKeys'

export function useOnboarding(orgId: string | null) {
  return useQuery({
    queryKey: queryKeys.hr.onboarding(orgId!),
    queryFn: () => listOnboarding(orgId!).then((r) => r.data as OnboardingProcess[]),
    enabled: !!orgId,
  })
}

export function useCreateOnboarding(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => createOnboarding(orgId, body).then((r) => r.data as OnboardingProcess),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.onboarding(orgId) }),
  })
}

export function useUpdateOnboarding(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ processId, body }: { processId: string; body: Record<string, unknown> }) =>
      updateOnboarding(orgId, processId, body).then((r) => r.data as OnboardingProcess),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.onboarding(orgId) }),
  })
}

export function useOffboarding(orgId: string | null) {
  return useQuery({
    queryKey: queryKeys.hr.offboarding(orgId!),
    queryFn: () => listOffboarding(orgId!).then((r) => r.data as OffboardingProcess[]),
    enabled: !!orgId,
  })
}

export function useCreateOffboarding(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => createOffboarding(orgId, body).then((r) => r.data as OffboardingProcess),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.offboarding(orgId) }),
  })
}

export function useUpdateOffboarding(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ processId, body }: { processId: string; body: Record<string, unknown> }) =>
      updateOffboarding(orgId, processId, body).then((r) => r.data as OffboardingProcess),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.offboarding(orgId) }),
  })
}

export function useLeaveRequests(orgId: string | null) {
  return useQuery({
    queryKey: queryKeys.hr.leave(orgId!),
    queryFn: () => listLeaveRequests(orgId!).then((r) => r.data as LeaveRequest[]),
    enabled: !!orgId,
  })
}

export function useCreateLeaveRequest(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => createLeaveRequest(orgId, body).then((r) => r.data as LeaveRequest),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.leave(orgId) }),
  })
}

export function useUpdateLeaveRequest(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ requestId, body }: { requestId: string; body: Record<string, unknown> }) =>
      updateLeaveRequest(orgId, requestId, body).then((r) => r.data as LeaveRequest),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.leave(orgId) }),
  })
}

export function useHRDocuments(orgId: string | null) {
  return useQuery({
    queryKey: queryKeys.hr.documents(orgId!),
    queryFn: () => listHRDocuments(orgId!).then((r) => r.data as HRDocument[]),
    enabled: !!orgId,
  })
}

export function useCreateHRDocument(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => createHRDocument(orgId, body).then((r) => r.data as HRDocument),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.documents(orgId) }),
  })
}

export function useUpdateHRDocument(orgId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ documentId, body }: { documentId: string; body: Record<string, unknown> }) =>
      updateHRDocument(orgId, documentId, body).then((r) => r.data as HRDocument),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hr.documents(orgId) }),
  })
}
