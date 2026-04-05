import type { ShellType, OrgRole } from '@/types'
import type { PlatformRole } from '@/stores/authStore'
import {
  Building2,
  Users, FolderKanban, Files,
  LayoutDashboard,
  UserPlus, UserCircle,
  UserCheck, UserMinus,
  CreditCard,
  LifeBuoy, CheckSquare,
  Shield, ClipboardCheck,
  Megaphone, HeadphonesIcon, Scale, DollarSign,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  labelKey: string
  icon: LucideIcon
  /** Roles that can see this item (empty = all roles in the shell) */
  roles?: OrgRole[]
  /** Whether this item requires platform-level isSuperAdmin */
  requiresSuperAdmin?: boolean
  /** Platform roles that can see this item */
  platformRoles?: PlatformRole[]
  /** Badge type for visual indicators */
  badge?: 'emergency' | 'governance' | 'count'
}

export interface NavSection {
  labelKey: string
  items: NavItem[]
}

// ── Company Shell Navigation ──
export const companyNav: NavSection[] = [
  {
    labelKey: 'nav.sections.overview',
    items: [
      { to: '/company/people', labelKey: 'nav.employees', icon: Users },
      { to: '/company/teams', labelKey: 'nav.teams', icon: Users },
    ],
  },
  {
    labelKey: 'nav.sections.management',
    items: [
      { to: '/company/approvals', labelKey: 'nav.approvals', icon: ClipboardCheck, roles: ['founder', 'ceo', 'hr', 'admin'] },
      { to: '/company/roles', labelKey: 'nav.roleManagement', icon: Shield, roles: ['founder', 'admin'] },
      { to: '/company/join-requests', labelKey: 'nav.joinRequests', icon: UserPlus, roles: ['founder', 'ceo', 'hr', 'recruiter'] },
      { to: '/company/documents', labelKey: 'nav.documents', icon: Files, roles: ['founder', 'ceo', 'hr', 'recruiter'] },
      { to: '/company/subscription', labelKey: 'tariffs.title', icon: CreditCard, roles: ['founder', 'ceo', 'superadmin', 'accountant'] },
    ],
  },
  {
    labelKey: 'nav.sections.hr',
    items: [
      { to: '/company/hr', labelKey: 'nav.hrWorkspace', icon: Users, roles: ['founder', 'ceo', 'hr', 'recruiter', 'hiring_manager'] },
      { to: '/company/hr/onboarding', labelKey: 'nav.onboarding', icon: UserCheck, roles: ['founder', 'ceo', 'hr'] },
      { to: '/company/hr/offboarding', labelKey: 'nav.offboarding', icon: UserMinus, roles: ['founder', 'ceo', 'hr'] },
    ],
  },
]

export const platformNav: NavSection[] = [
  {
    labelKey: 'nav.sections.overview',
    items: [
      { to: '/platform', labelKey: 'nav.platformOverview', icon: LayoutDashboard },
      { to: '/platform/companies', labelKey: 'nav.companies', icon: Building2, platformRoles: ['superadmin', 'moderator'] },
      { to: '/platform/users', labelKey: 'nav.platformUsers', icon: Users, platformRoles: ['superadmin', 'tech_support'] },
    ],
  },
  {
    labelKey: 'nav.sections.management',
    items: [
      { to: '/platform/moderation', labelKey: 'nav.moderation', icon: Scale, platformRoles: ['superadmin', 'moderator'] },
      { to: '/platform/support', labelKey: 'nav.techSupport', icon: HeadphonesIcon, platformRoles: ['superadmin', 'tech_support'] },
      { to: '/platform/billing', labelKey: 'nav.billing', icon: DollarSign, platformRoles: ['superadmin', 'accounting'] },
      { to: '/platform/marketing', labelKey: 'nav.marketing', icon: Megaphone, platformRoles: ['superadmin', 'marketing'] },
    ],
  },
  {
    labelKey: 'nav.sections.security',
    items: [
      { to: '/platform/audit-log', labelKey: 'nav.auditLog', icon: Shield, platformRoles: ['superadmin'] },
    ],
  },
]

export const departmentNav: NavSection[] = [
  {
    labelKey: 'nav.sections.workspace',
    items: [
      { to: '/department', labelKey: 'nav.departmentHome', icon: LayoutDashboard },
      { to: '/department/:id/board', labelKey: 'nav.todo', icon: CheckSquare },
      { to: '/department/:id/members', labelKey: 'nav.members', icon: Users },
    ],
  },
]

// ── Personal cabinet link (added to sidebar bottom) ──
export const personalCabinetItem: NavItem = {
  to: '/profile',
  labelKey: 'nav.personalCabinet',
  icon: UserCircle,
}

/** Get navigation config for a given shell */
export function getNavForShell(shell: ShellType): NavSection[] {
  switch (shell) {
    case 'platform': return platformNav
    case 'company': return companyNav
    case 'department': return departmentNav
    default: return companyNav
  }
}

/** Filter nav items by role */
export function filterNavByRole(
  sections: NavSection[],
  role: OrgRole | null,
  isSuperAdmin: boolean,
  platformRole?: PlatformRole | null,
): NavSection[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.requiresSuperAdmin && !isSuperAdmin) return false
        // Platform role filtering
        if (item.platformRoles && item.platformRoles.length > 0) {
          if (isSuperAdmin) return true
          if (!platformRole) return false
          return item.platformRoles.includes(platformRole)
        }
        if (!item.roles || item.roles.length === 0) return true
        if (isSuperAdmin) return true
        if (!role) return false
        return item.roles.includes(role)
      }),
    }))
    .filter((section) => section.items.length > 0)
}
