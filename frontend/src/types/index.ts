export interface User {
  id: string
  email: string
  full_name: string
  first_name?: string
  last_name?: string
  patronymic?: string
  phone?: string
  bio?: string
  specialty?: string
  avatar_url?: string
  socials_json?: string
  is_superadmin?: boolean
  platform_role?: string | null
  totp_enabled?: boolean
  position?: string
  experience_years?: number
  skills?: string[]
  education?: string
  city?: string
  portfolio_url?: string
  is_looking_for_job?: boolean
  desired_salary?: number
  org_id?: string
  org_role?: OrgRole | null
}

export interface OnboardingProcess {
  id: string
  org_id: string
  employee_id: string
  mentor_id?: string | null
  job_title?: string | null
  start_date?: string | null
  status: string
  checklist: Array<{ label: string; done: boolean }>
  notes?: string | null
  created_at: string
  updated_at: string
}

export interface OffboardingProcess {
  id: string
  org_id: string
  employee_id: string
  last_day?: string | null
  reason?: string | null
  status: string
  checklist: Array<{ label: string; done: boolean }>
  created_at: string
  updated_at: string
}

export interface LeaveRequest {
  id: string
  org_id: string
  employee_id: string
  requested_by_id: string
  approved_by_id?: string | null
  leave_type: string
  start_date: string
  end_date: string
  days_count: number
  status: string
  reason?: string | null
  created_at: string
  updated_at: string
}

export interface HRDocument {
  id: string
  org_id: string
  employee_id?: string | null
  created_by?: string | null
  name: string
  document_type: string
  status: string
  file_url?: string | null
  meta_json: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface BillingPlan {
  id: string
  code: string
  name: string
  billing_period: string
  price_amount: number
  currency: string
  members_limit?: number | null
  projects_limit?: number | null
  features: string[]
  is_active: boolean
}

export interface Subscription {
  id: string
  org_id: string
  plan_id: string
  status: string
  seats: number
  started_at: string
  ends_at?: string | null
  trial_ends_at?: string | null
  created_at: string
  updated_at: string
}

export interface Invoice {
  id: string
  org_id: string
  subscription_id?: string | null
  invoice_number: string
  status: string
  amount: number
  currency: string
  description?: string | null
  due_at?: string | null
  paid_at?: string | null
  created_at: string
}

export interface BillingOverview {
  plans: BillingPlan[]
  active_subscription?: Subscription | null
  invoices: Invoice[]
}

export interface Vacancy {
  id: string
  org_id: string
  owner_recruiter_id?: string | null
  hiring_manager_id?: string | null
  title: string
  description?: string | null
  city?: string | null
  salary_from?: number | null
  salary_to?: number | null
  employment_type?: string | null
  experience_years?: number | null
  skills: string[]
  status: string
  approval_status: string
  budget_status: string
  budget_approved_by?: string | null
  budget_approved_at?: string | null
  budget_notes?: string | null
  approved_by?: string | null
  approved_at?: string | null
  published_at?: string | null
  created_at: string
  updated_at: string
}

export interface JobApplication {
  id: string
  org_id: string
  vacancy_id: string
  applicant_user_id?: string | null
  full_name: string
  email: string
  phone?: string | null
  cover_letter?: string | null
  source: string
  status: string
  stage: string
  rating?: number | null
  recruiter_summary?: string | null
  rejection_reason?: string | null
  reviewed_by_id?: string | null
  next_step_at?: string | null
  created_at: string
  updated_at: string
  reviewed_at?: string | null
}

export interface InterviewSession {
  id: string
  org_id: string
  vacancy_id: string
  application_id: string
  stage: string
  scheduled_at?: string | null
  format?: string | null
  status: string
  interviewer_name?: string | null
  interviewer_id?: string | null
  feedback?: string | null
  score?: number | null
  created_by?: string | null
  created_at: string
  updated_at: string
}

export interface RecruiterNote {
  id: string
  org_id: string
  vacancy_id: string
  application_id: string
  author_id?: string | null
  body: string
  visibility: string
  created_at: string
  updated_at: string
}

export interface HiringOffer {
  id: string
  org_id: string
  vacancy_id: string
  application_id: string
  status: string
  title?: string | null
  salary_amount?: number | null
  currency: string
  starts_at?: string | null
  expires_at?: string | null
  benefits: string[]
  terms?: string | null
  created_by?: string | null
  approved_by?: string | null
  created_at: string
  updated_at: string
}

export interface VacancyAnalytics {
  total_vacancies: number
  published_vacancies: number
  approval_queue: number
  budget_pending: number
  total_applications: number
  hired_candidates: number
  offers_sent: number
  stage_counts: Record<string, number>
}

export type OrgRole =
  | 'founder'
  | 'ceo'
  | 'superadmin'
  | 'hr'
  | 'recruiter'
  | 'hiring_manager'
  | 'accountant'
  | 'sysadmin'
  | 'admin'
  | 'team_lead'
  | 'project_manager'
  | 'developer'
  | 'member'

// ── Shell / Context system ──

/** The interface shells that determine what the user sees */
export type ShellType = 'platform' | 'company' | 'department'

/** Active context describes WHERE the user is working right now */
export interface AppContext {
  shell: ShellType
  orgId?: string | null
  projectId?: string | null
  /** True when superadmin is in emergency access mode */
  emergencyMode?: boolean
  /** Reason for emergency access (required when emergencyMode is true) */
  emergencyReason?: string
}

/** Maps roles to their primary (default) shell */
export const ROLE_DEFAULT_SHELL: Record<OrgRole, ShellType> = {
  founder: 'company',
  superadmin: 'platform',
  sysadmin: 'company',
  ceo: 'company',
  hr: 'company',
  recruiter: 'company',
  hiring_manager: 'company',
  accountant: 'company',
  admin: 'company',
  team_lead: 'company',
  project_manager: 'company',
  developer: 'company',
  member: 'company',
}

/** Which shells each role is allowed to access */
export const ROLE_ALLOWED_SHELLS: Record<OrgRole, ShellType[]> = {
  founder: ['company', 'department'],
  superadmin: ['platform', 'company', 'department'],
  sysadmin: ['company', 'department'],
  ceo: ['company', 'department'],
  hr: ['company'],
  recruiter: ['company'],
  hiring_manager: ['company', 'department'],
  accountant: ['company'],
  admin: ['company', 'department'],
  team_lead: ['company', 'department'],
  project_manager: ['company', 'department'],
  developer: ['company', 'department'],
  member: ['company'],
}

/** Human-readable role labels (actual roles, not legacy labels) */
export const ROLE_LABELS: Record<OrgRole, string> = {
  founder: 'Founder',
  ceo: 'CEO',
  superadmin: 'Super Admin',
  hr: 'HR',
  recruiter: 'Recruiter',
  hiring_manager: 'Hiring Manager',
  accountant: 'Accountant',
  sysadmin: 'System Admin',
  admin: 'Admin',
  team_lead: 'Team Lead',
  project_manager: 'Projects Manager',
  developer: 'Developer',
  member: 'Member',
}

/** Color classes for role badges */
export const ROLE_COLORS: Partial<Record<OrgRole, string>> = {
  founder: 'bg-red-500/10 text-red-600',
  ceo: 'bg-red-500/10 text-red-600',
  superadmin: 'bg-blue-500/10 text-blue-600',
  hr: 'bg-emerald-500/10 text-emerald-600',
  recruiter: 'bg-indigo-500/10 text-indigo-600',
  hiring_manager: 'bg-orange-500/10 text-orange-600',
  accountant: 'bg-sky-500/10 text-sky-600',
  sysadmin: 'bg-blue-500/10 text-blue-600',
  admin: 'bg-blue-500/10 text-blue-600',
  team_lead: 'bg-amber-500/10 text-amber-600',
  project_manager: 'bg-amber-500/10 text-amber-600',
  developer: 'bg-violet-500/10 text-violet-600',
  member: 'bg-gray-500/10 text-gray-600',
}

export interface Org {
  id: string
  name: string
  code?: string
  join_code: string
  owner_id?: string
  description?: string
  industry?: string
  website?: string
  logo_url?: string
  is_active?: boolean
  suspended_at?: string
  max_members?: number
  auto_approve?: boolean
  welcome_message?: string
  theme_color?: string
}

export interface ExploreOrg extends Org {
  is_member: boolean
  viewer_role?: OrgRole | null
  member_count: number
}

export interface ExploreUser extends User {
  is_self: boolean
}

export interface OrgWithRole extends Org {
  role: OrgRole
}

export interface JoinRequest {
  id: string
  user_id: string
  user_email?: string
  user_full_name?: string | null
  org_id: string
  status: string
  comment?: string | null
  reviewed_by?: string | null
  created_at: string
  reviewed_at?: string | null
}

export interface Project {
  id: string
  name: string
  description?: string
  org_id: string
}

export interface Team {
  id: string
  name: string
  project_id?: string
  org_id: string
  members?: TeamMember[]
}

export interface TeamMember {
  user_id: string
  role?: string
}

export interface Task {
  id: string
  title: string
  description?: string
  status: string
  assignee_id?: string
  team_id?: string
  due_date?: string
  report?: string
  created_at: string
}

// Board types
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'

export interface TaskColumn {
  id: string
  org_id: string
  project_id: string
  name: string
  name_ru?: string | null
  name_kz?: string | null
  color?: string | null
  position: number
  mapped_status?: string | null
  created_at: string
}

export interface BoardTask {
  id: string
  org_id: string
  project_id?: string | null
  team_id?: string | null
  assignee_id?: string | null
  column_id?: string | null
  title: string
  description?: string | null
  status: string
  priority?: string | null
  story_points?: number | null
  position: number
  report?: string | null
  due_date?: string | null
  reminders?: Record<string, unknown> | null
  created_at: string
  checklist_total: number
  checklist_done: number
  comments_count: number
}

export interface TaskChecklistItem {
  id: string
  task_id: string
  text: string
  is_done: boolean
  position: number
  created_at: string
}

export interface TaskComment {
  id: string
  org_id: string
  task_id: string
  user_id: string
  text: string
  created_at: string
  updated_at?: string | null
}

export interface TaskAttachment {
  id: string
  org_id: string
  task_id: string
  filename: string
  path: string
  size_bytes: number
  content_type?: string | null
  uploaded_by?: string | null
  created_at: string
}

export interface ProjectStats {
  total_tasks: number
  by_status: Record<string, number>
  by_priority: Record<string, number>
  overdue: number
  total_story_points: number
}

export interface Session {
  id: string
  user_id: string
  device_name?: string
  os_name?: string
  started_at: string
  ended_at?: string
}

export interface ConsentStatus {
  accepted: boolean
  policy_version?: string
  accepted_at?: string
}

export interface Certificate {
  id: string
  org_id: string
  certificate_number: string
  issued_at: string
  expires_at: string
  status: 'active' | 'expired' | 'revoked'
  issued_by: string
  revoked_at?: string
  revoke_reason?: string
  pdf_url?: string
}

export interface Permission {
  id: string
  codename: string
  description?: string
}

export interface RolePermission {
  id: string
  role: string
  permission_id: string
}

export type KpiReport = Record<string, unknown>
export type AiScorecard = Record<string, unknown>
export type AuditLog = Record<string, unknown>
export type PrivacyRule = Record<string, unknown>
export type NotificationHook = Record<string, unknown>
export type ReportExport = Record<string, unknown>
export type ReportSchedule = Record<string, unknown>
export interface SupportMessage {
  id: string
  thread_id: string
  author_id: string
  author_name: string
  author_role: string
  body: string
  created_at: string
  attachments: SupportMessageAttachment[]
}

export interface SupportMessageAttachment {
  id: string
  file_name: string
  content_type: string
  size_bytes: number
  url: string
}

export interface SupportThread {
  id: string
  org_id: string
  requester_id: string
  requester_name: string
  requester_role: string
  subject: string
  status: 'open' | 'answered' | 'closed'
  created_at: string
  updated_at: string
  last_message_preview?: string | null
  unread_count: number
  messages: SupportMessage[]
}

export interface SupportStats {
  total: number
  open: number
  answered: number
  closed: number
  unread_total: number
}

// ── Metrics ──

export interface SessionMetrics {
  id: string
  org_id: string
  session_id: string
  user_id: string
  started_at: string
  ended_at?: string | null
  duration_seconds?: number | null
  device_name?: string | null
  os_name?: string | null
  ip_address?: string | null
  actions_count?: number
  pages_visited?: number
  last_activity_at?: string | null
}

export interface UserMetrics {
  user_id: string
  org_id: string
  total_sessions: number
  total_tasks: number
  completed_tasks: number
  total_projects: number
  active_projects: number
  total_story_points?: number
  average_session_duration?: number | null
  last_active_at?: string | null
  start_date?: string
  end_date?: string
  project_id?: string
}
