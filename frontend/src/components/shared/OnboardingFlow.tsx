import { useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  Building2, Users, ArrowRight, ArrowLeft, Plus, Loader2, Sparkles,
  CheckCircle2, Briefcase, Factory, GraduationCap, ShoppingBag, Stethoscope,
  Code2, Landmark, Truck, Palette, Rocket, Globe, Shield, CreditCard,
  Star, Crown, Zap, BarChart3, Lock, UserPlus, Mail, Copy, Check,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCreateOrg, useJoinOrg } from '@/hooks/useOrg'
import { toast } from 'sonner'

/* ═══════════════════════════════════════════════════
   Types & Constants
   ═══════════════════════════════════════════════════ */

type WizardPath = null | 'create' | 'join'
type CreateStep = 'details' | 'industry' | 'plan' | 'invite' | 'review'

const CREATE_STEPS: { key: CreateStep; label: string }[] = [
  { key: 'details', label: 'Company' },
  { key: 'industry', label: 'Industry' },
  { key: 'plan', label: 'Plan' },
  { key: 'invite', label: 'Team' },
  { key: 'review', label: 'Launch' },
]

const INDUSTRIES = [
  { id: 'tech', label: 'Technology', icon: Code2, color: 'text-blue-400 bg-blue-500/10' },
  { id: 'finance', label: 'Finance & Banking', icon: Landmark, color: 'text-emerald-400 bg-emerald-500/10' },
  { id: 'healthcare', label: 'Healthcare', icon: Stethoscope, color: 'text-red-400 bg-red-500/10' },
  { id: 'education', label: 'Education', icon: GraduationCap, color: 'text-violet-400 bg-violet-500/10' },
  { id: 'retail', label: 'Retail & E-commerce', icon: ShoppingBag, color: 'text-amber-400 bg-amber-500/10' },
  { id: 'manufacturing', label: 'Manufacturing', icon: Factory, color: 'text-orange-400 bg-orange-500/10' },
  { id: 'logistics', label: 'Logistics', icon: Truck, color: 'text-cyan-400 bg-cyan-500/10' },
  { id: 'creative', label: 'Creative & Design', icon: Palette, color: 'text-pink-400 bg-pink-500/10' },
  { id: 'startup', label: 'Startup', icon: Rocket, color: 'text-indigo-400 bg-indigo-500/10' },
  { id: 'other', label: 'Other', icon: Globe, color: 'text-white/50 bg-white/5' },
]

const COMPANY_SIZES = [
  { id: '1-10', label: '1–10', desc: 'Startup' },
  { id: '11-50', label: '11–50', desc: 'Small' },
  { id: '51-200', label: '51–200', desc: 'Medium' },
  { id: '201-1000', label: '201–1000', desc: 'Large' },
  { id: '1000+', label: '1000+', desc: 'Enterprise' },
]

const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    price: 'Free',
    period: '',
    icon: Zap,
    color: 'text-emerald-400',
    borderColor: 'border-emerald-500/20',
    bgColor: 'bg-emerald-500/5',
    features: ['Up to 10 users', 'Basic dashboards', 'Email support', 'Core modules'],
    highlighted: false,
  },
  {
    id: 'business',
    name: 'Business',
    price: '$29',
    period: '/user/mo',
    icon: Crown,
    color: 'text-primary',
    borderColor: 'border-primary/30',
    bgColor: 'bg-primary/5',
    features: ['Unlimited users', 'Advanced analytics', 'Priority support', 'All modules', 'API access', 'Custom roles'],
    highlighted: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    icon: Shield,
    color: 'text-violet-400',
    borderColor: 'border-violet-500/20',
    bgColor: 'bg-violet-500/5',
    features: ['Everything in Business', 'Dedicated support', 'SLA guarantee', 'Custom integrations', 'On-premise option', 'SSO & SAML'],
    highlighted: false,
  },
]

/* ═══════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════ */

function StepIndicator({ steps, currentIndex }: { steps: typeof CREATE_STEPS; currentIndex: number }) {
  return (
    <div className="flex items-center justify-center gap-1 mb-8">
      {steps.map((step, i) => (
        <div key={step.key} className="flex items-center">
          <div className="flex flex-col items-center">
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold transition-all duration-300',
                i < currentIndex && 'bg-emerald-500/20 text-emerald-400',
                i === currentIndex && 'bg-primary/20 text-primary ring-2 ring-primary/30',
                i > currentIndex && 'bg-white/5 text-white/20',
              )}
            >
              {i < currentIndex ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </div>
            <span className={cn(
              'mt-1.5 text-[10px] font-medium transition-colors',
              i === currentIndex ? 'text-white/70' : 'text-white/20',
            )}>
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={cn(
              'mx-2 h-px w-8 sm:w-12 transition-colors mt-[-14px]',
              i < currentIndex ? 'bg-emerald-500/30' : 'bg-white/8',
            )} />
          )}
        </div>
      ))}
    </div>
  )
}

function WizardCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(
      'rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 sm:p-8 backdrop-blur-sm',
      className,
    )}>
      {children}
    </div>
  )
}

/* ═══════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════ */

interface OnboardingFlowProps {
  onDismiss?: () => void
}

export function OnboardingFlow({ onDismiss }: OnboardingFlowProps = {}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const createOrgMutation = useCreateOrg()
  const joinOrgMutation = useJoinOrg()

  // Wizard state
  const [path, setPath] = useState<WizardPath>(null)
  const [createStepIdx, setCreateStepIdx] = useState(0)

  // Company creation form
  const [companyName, setCompanyName] = useState('')
  const [companyDesc, setCompanyDesc] = useState('')
  const [industry, setIndustry] = useState('')
  const [companySize, setCompanySize] = useState('')
  const [selectedPlan, setSelectedPlan] = useState('starter')
  const [inviteEmails, setInviteEmails] = useState<string[]>([''])

  // Join form
  const [joinCode, setJoinCode] = useState('')

  // Animation key for smooth transitions
  const [animKey, setAnimKey] = useState(0)

  const goStep = useCallback((dir: 1 | -1) => {
    setCreateStepIdx((p) => Math.max(0, Math.min(CREATE_STEPS.length - 1, p + dir)))
    setAnimKey((k) => k + 1)
  }, [])

  /* ── Submit create ── */
  async function handleCreate() {
    if (!companyName.trim()) return
    try {
      await createOrgMutation.mutateAsync(companyName.trim())
      toast.success('Company created successfully! Welcome aboard.')
      navigate('/company')
    } catch {
      toast.error('Failed to create company. Please try again.')
    }
  }

  /* ── Submit join ── */
  async function handleJoin() {
    if (!joinCode.trim()) return
    try {
      await joinOrgMutation.mutateAsync(joinCode.trim())
      toast.success('Join request sent! You\'ll be notified when approved.')
      setPath(null)
    } catch {
      toast.error('Invalid code or request failed.')
    }
  }

  /* ═══════════════════════════════════════════
     Path Selection Screen
     ═══════════════════════════════════════════ */
  if (path === null) {
    return (
      <div className="mx-auto max-w-2xl py-8 sm:py-12 px-4 animate-fade-in">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-violet-500/20 border border-primary/10">
            <Sparkles className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            {t('onboarding.welcome', 'Welcome to Bloom OS')}
          </h1>
          <p className="mt-3 text-[14px] text-white/40 max-w-md mx-auto leading-relaxed">
            {t('onboarding.welcomeDesc', 'Set up your workspace in minutes. Create a new company or join an existing one.')}
          </p>
        </div>

        {/* Path cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Create */}
          <button
            onClick={() => { setPath('create'); setAnimKey((k) => k + 1) }}
            className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] p-7 text-left transition-all duration-300 hover:border-primary/20 hover:bg-primary/[0.03] hover:shadow-[0_0_30px_rgba(59,130,246,0.08)]"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 mb-4">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-[16px] font-semibold text-white mb-1.5">
                {t('onboarding.createOrg', 'Create a company')}
              </h3>
              <p className="text-[13px] text-white/35 leading-relaxed">
                {t('onboarding.createOrgDesc', 'You\'ll become the CEO with full control over settings, roles, and teams.')}
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-[12px] font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                Get started <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </button>

          {/* Join */}
          <button
            onClick={() => { setPath('join'); setAnimKey((k) => k + 1) }}
            className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] p-7 text-left transition-all duration-300 hover:border-emerald-500/20 hover:bg-emerald-500/[0.03] hover:shadow-[0_0_30px_rgba(16,185,129,0.08)]"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 mb-4">
                <Users className="h-6 w-6 text-emerald-400" />
              </div>
              <h3 className="text-[16px] font-semibold text-white mb-1.5">
                {t('onboarding.joinOrg', 'Join a company')}
              </h3>
              <p className="text-[13px] text-white/35 leading-relaxed">
                {t('onboarding.joinOrgDesc', 'Enter the invite code from your employer to request access.')}
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-[12px] font-medium text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity">
                Enter code <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </div>
          </button>
        </div>

        {/* Quick links */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-[12px] text-white/20">
          <button onClick={() => navigate('/profile')} className="hover:text-white/50 transition-colors">
            Setup profile
          </button>
          <span>·</span>
          <button onClick={() => navigate('/vacancies')} className="hover:text-white/50 transition-colors">
            Browse vacancies
          </button>
          {onDismiss && (
            <>
              <span>·</span>
              <button onClick={onDismiss} className="hover:text-white/50 transition-colors">
                Skip for now
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  /* ═══════════════════════════════════════════
     Join Flow
     ═══════════════════════════════════════════ */
  if (path === 'join') {
    return (
      <div className="mx-auto max-w-md py-8 sm:py-12 px-4 animate-fade-in" key={animKey}>
        <button
          onClick={() => setPath(null)}
          className="flex items-center gap-1.5 text-[12px] text-white/30 hover:text-white/60 transition-colors mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>

        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 border border-emerald-500/10">
            <Users className="h-7 w-7 text-emerald-400" />
          </div>
          <h2 className="text-xl font-bold text-white">Join a company</h2>
          <p className="mt-2 text-[13px] text-white/35">
            Enter the organization code from your employer
          </p>
        </div>

        <WizardCard>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-white/40">Organization Code</label>
              <input
                placeholder="e.g. BLOOM-XXXX-XXXX"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                autoFocus
                className="w-full h-11 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-[14px] font-mono text-white placeholder:text-white/15 focus:border-emerald-500/30 focus:outline-none focus:ring-1 focus:ring-emerald-500/20 transition-all"
              />
            </div>
            <button
              onClick={handleJoin}
              disabled={!joinCode.trim() || joinOrgMutation.isPending}
              className="flex w-full h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-[14px] font-semibold text-white hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {joinOrgMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <ArrowRight className="h-4 w-4" />
                  Send Join Request
                </>
              )}
            </button>
          </div>
        </WizardCard>

        <div className="mt-5 rounded-xl border border-white/[0.04] bg-white/[0.01] p-4">
          <p className="text-[12px] text-white/25 leading-relaxed">
            Your HR manager or company admin can provide the organization code. After submitting, your request will be reviewed and you'll be notified once approved.
          </p>
        </div>
      </div>
    )
  }

  /* ═══════════════════════════════════════════
     Create Flow — Multi-step wizard
     ═══════════════════════════════════════════ */
  const currentStep = CREATE_STEPS[createStepIdx].key

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-10 px-4 animate-fade-in" key={animKey}>
      {/* Back to path selection */}
      {createStepIdx === 0 && (
        <button
          onClick={() => setPath(null)}
          className="flex items-center gap-1.5 text-[12px] text-white/30 hover:text-white/60 transition-colors mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
      )}

      {/* Step indicator */}
      <StepIndicator steps={CREATE_STEPS} currentIndex={createStepIdx} />

      {/* ── Step: Company Details ── */}
      {currentStep === 'details' && (
        <div className="animate-fade-in">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Tell us about your company</h2>
            <p className="mt-2 text-[13px] text-white/35">Basic information to set up your workspace</p>
          </div>

          <WizardCard>
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-white/40">Company Name *</label>
                <input
                  placeholder="Acme Corporation"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  autoFocus
                  className="w-full h-11 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-[14px] text-white placeholder:text-white/15 focus:border-primary/30 focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-white/40">Description</label>
                <textarea
                  placeholder="Brief description of what your company does..."
                  value={companyDesc}
                  onChange={(e) => setCompanyDesc(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-[14px] text-white placeholder:text-white/15 focus:border-primary/30 focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all resize-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-[12px] font-medium text-white/40">Company Size</label>
                <div className="flex flex-wrap gap-2">
                  {COMPANY_SIZES.map((size) => (
                    <button
                      key={size.id}
                      onClick={() => setCompanySize(size.id)}
                      className={cn(
                        'rounded-lg px-4 py-2 text-[13px] font-medium transition-all border',
                        companySize === size.id
                          ? 'bg-primary/10 text-primary border-primary/20'
                          : 'text-white/30 border-white/[0.06] hover:border-white/10 hover:text-white/50 bg-white/[0.01]',
                      )}
                    >
                      <span className="font-semibold">{size.label}</span>
                      <span className="text-[11px] ml-1 opacity-60">{size.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </WizardCard>
        </div>
      )}

      {/* ── Step: Industry ── */}
      {currentStep === 'industry' && (
        <div className="animate-fade-in">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-white">What's your industry?</h2>
            <p className="mt-2 text-[13px] text-white/35">We'll customize your workspace based on your sector</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {INDUSTRIES.map((ind) => {
              const Icon = ind.icon
              const selected = industry === ind.id
              return (
                <button
                  key={ind.id}
                  onClick={() => setIndustry(ind.id)}
                  className={cn(
                    'flex flex-col items-center gap-3 rounded-xl p-5 border transition-all duration-200',
                    selected
                      ? 'border-primary/30 bg-primary/[0.05] shadow-[0_0_20px_rgba(59,130,246,0.08)]'
                      : 'border-white/[0.06] bg-white/[0.01] hover:border-white/10 hover:bg-white/[0.03]',
                  )}
                >
                  <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg', ind.color.split(' ')[1])}>
                    <Icon className={cn('h-5 w-5', ind.color.split(' ')[0])} />
                  </div>
                  <span className={cn(
                    'text-[12px] font-medium text-center',
                    selected ? 'text-white' : 'text-white/40',
                  )}>
                    {ind.label}
                  </span>
                  {selected && (
                    <div className="absolute top-2 right-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Step: Plan Selection ── */}
      {currentStep === 'plan' && (
        <div className="animate-fade-in">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Choose your plan</h2>
            <p className="mt-2 text-[13px] text-white/35">Start free, upgrade anytime. No credit card required.</p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {PLANS.map((plan) => {
              const Icon = plan.icon
              const selected = selectedPlan === plan.id
              return (
                <button
                  key={plan.id}
                  onClick={() => setSelectedPlan(plan.id)}
                  className={cn(
                    'relative rounded-2xl p-6 text-left border transition-all duration-200',
                    selected
                      ? cn(plan.borderColor, plan.bgColor, 'shadow-lg')
                      : 'border-white/[0.06] bg-white/[0.01] hover:border-white/10',
                    plan.highlighted && selected && 'ring-1 ring-primary/20',
                  )}
                >
                  {plan.highlighted && (
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
                      Popular
                    </div>
                  )}

                  <div className="flex items-center gap-3 mb-4">
                    <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg', plan.bgColor)}>
                      <Icon className={cn('h-4.5 w-4.5', plan.color)} />
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-white">{plan.name}</h3>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1 mb-4">
                    <span className="text-2xl font-bold text-white">{plan.price}</span>
                    {plan.period && <span className="text-[12px] text-white/30">{plan.period}</span>}
                  </div>

                  <div className="space-y-2">
                    {plan.features.map((f) => (
                      <div key={f} className="flex items-center gap-2 text-[12px] text-white/40">
                        <Check className={cn('h-3 w-3 shrink-0', selected ? plan.color : 'text-white/20')} />
                        {f}
                      </div>
                    ))}
                  </div>

                  {selected && (
                    <div className="absolute top-3 right-3">
                      <CheckCircle2 className={cn('h-5 w-5', plan.color)} />
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Step: Invite Team ── */}
      {currentStep === 'invite' && (
        <div className="animate-fade-in">
          <div className="text-center mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Invite your team</h2>
            <p className="mt-2 text-[13px] text-white/35">Optional — you can always invite people later</p>
          </div>

          <WizardCard>
            <div className="space-y-4">
              <label className="block text-[12px] font-medium text-white/40">Team member emails</label>
              {inviteEmails.map((email, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 shrink-0">
                    <Mail className="h-3.5 w-3.5 text-white/20" />
                  </div>
                  <input
                    placeholder="colleague@company.com"
                    value={email}
                    onChange={(e) => {
                      const next = [...inviteEmails]
                      next[i] = e.target.value
                      setInviteEmails(next)
                    }}
                    className="flex-1 h-10 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-[13px] text-white placeholder:text-white/15 focus:border-primary/30 focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all"
                  />
                  {inviteEmails.length > 1 && (
                    <button
                      onClick={() => setInviteEmails(inviteEmails.filter((_, j) => j !== i))}
                      className="text-white/15 hover:text-red-400 transition-colors text-[18px] px-1"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}

              {inviteEmails.length < 10 && (
                <button
                  onClick={() => setInviteEmails([...inviteEmails, ''])}
                  className="flex items-center gap-2 text-[12px] font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add another
                </button>
              )}
            </div>
          </WizardCard>

          <p className="mt-4 text-center text-[11px] text-white/15">
            Invitations will be sent after your company is approved
          </p>
        </div>
      )}

      {/* ── Step: Review & Launch ── */}
      {currentStep === 'review' && (
        <div className="animate-fade-in">
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-emerald-500/20 border border-primary/10">
              <Rocket className="h-7 w-7 text-primary" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Ready to launch</h2>
            <p className="mt-2 text-[13px] text-white/35">Review your setup and create your company</p>
          </div>

          <WizardCard className="space-y-5">
            {/* Summary rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                <span className="text-[12px] text-white/30">Company</span>
                <span className="text-[13px] font-medium text-white">{companyName || '—'}</span>
              </div>
              {companyDesc && (
                <div className="flex items-start justify-between py-2 border-b border-white/[0.04]">
                  <span className="text-[12px] text-white/30 shrink-0">Description</span>
                  <span className="text-[13px] text-white/60 text-right ml-4">{companyDesc}</span>
                </div>
              )}
              <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                <span className="text-[12px] text-white/30">Industry</span>
                <span className="text-[13px] font-medium text-white">
                  {INDUSTRIES.find((i) => i.id === industry)?.label || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                <span className="text-[12px] text-white/30">Size</span>
                <span className="text-[13px] font-medium text-white">
                  {COMPANY_SIZES.find((s) => s.id === companySize)?.label || '—'} employees
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                <span className="text-[12px] text-white/30">Plan</span>
                <span className={cn(
                  'text-[13px] font-medium',
                  PLANS.find((p) => p.id === selectedPlan)?.color,
                )}>
                  {PLANS.find((p) => p.id === selectedPlan)?.name}
                </span>
              </div>
              {inviteEmails.filter(Boolean).length > 0 && (
                <div className="flex items-center justify-between py-2">
                  <span className="text-[12px] text-white/30">Invites</span>
                  <span className="text-[13px] font-medium text-white">
                    {inviteEmails.filter(Boolean).length} team member{inviteEmails.filter(Boolean).length > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>

            {/* What happens next */}
            <div className="rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-white/25 mb-3">What happens next</h4>
              {[
                { icon: CheckCircle2, text: 'Your company is created instantly', color: 'text-emerald-400' },
                { icon: Crown, text: 'You become the CEO with full access', color: 'text-amber-400' },
                { icon: Shield, text: 'Moderation review (usually under 24h)', color: 'text-blue-400' },
                { icon: UserPlus, text: 'Team invitations are sent upon approval', color: 'text-violet-400' },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-3">
                  <item.icon className={cn('h-4 w-4 shrink-0', item.color)} />
                  <span className="text-[12px] text-white/40">{item.text}</span>
                </div>
              ))}
            </div>
          </WizardCard>
        </div>
      )}

      {/* ── Navigation buttons ── */}
      <div className="mt-8 flex items-center justify-between">
        <button
          onClick={() => createStepIdx === 0 ? setPath(null) : goStep(-1)}
          className="flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-5 py-2.5 text-[13px] font-medium text-white/50 hover:text-white/80 hover:bg-white/[0.04] transition-all"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {currentStep === 'review' ? (
          <button
            onClick={handleCreate}
            disabled={!companyName.trim() || createOrgMutation.isPending}
            className="flex items-center gap-2 rounded-xl bg-primary px-7 py-2.5 text-[14px] font-semibold text-white shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:-translate-y-0.5"
          >
            {createOrgMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                Launch Company
              </>
            )}
          </button>
        ) : (
          <button
            onClick={() => goStep(1)}
            disabled={currentStep === 'details' && !companyName.trim()}
            className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-primary/25 hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}
