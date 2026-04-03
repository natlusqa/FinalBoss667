import { Outlet } from 'react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ShellSidebar } from './ShellSidebar'
import { ShellHeader } from './ShellHeader'
import { MobileDrawer } from './MobileDrawer'
import { CommandPalette } from '@/components/shared/CommandPalette'
import { useShellSync } from '@/hooks/useShellSync'
import { usePageTitle } from '@/hooks/usePageTitle'

export function AppShell() {
  const { t } = useTranslation()
  useShellSync()
  usePageTitle()
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  return (
    <div className="app-shell-stage relative flex h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-[14%] h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute top-[18%] right-[8%] h-72 w-72 rounded-full bg-shell-company/10 blur-3xl" />
        <div className="absolute bottom-[-6rem] left-[38%] h-72 w-72 rounded-full bg-shell-project/10 blur-3xl" />
      </div>
      <CommandPalette />
      <a href="#main-content" className="skip-to-content">
        {t('a11y.skipToContent', 'Skip to content')}
      </a>

      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden md:block" role="complementary" aria-label="Sidebar">
        <ShellSidebar />
      </div>

      {/* Mobile drawer */}
      <MobileDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
      />

      <div className="relative z-10 flex flex-1 flex-col overflow-hidden">
        <ShellHeader onMobileMenuToggle={() => setMobileDrawerOpen(true)} />
        <main id="main-content" className="page-enter flex-1 overflow-auto" role="main">
          <div className="mx-auto flex min-h-full w-full max-w-[var(--content-max-width)] flex-col px-4 py-4 md:px-6 md:py-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
