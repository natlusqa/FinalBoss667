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
    <div className="app-shell-stage relative flex h-screen overflow-hidden">
      <CommandPalette />

      {/* Accessibility: skip link */}
      <a href="#main-content" className="skip-to-content">
        {t('a11y.skipToContent', 'Skip to content')}
      </a>

      {/* Desktop sidebar */}
      <div className="hidden md:flex" role="complementary" aria-label="Sidebar">
        <ShellSidebar />
      </div>

      {/* Mobile drawer */}
      <MobileDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
      />

      {/* Main content area */}
      <div className="relative flex flex-1 flex-col overflow-hidden">
        <ShellHeader onMobileMenuToggle={() => setMobileDrawerOpen(true)} />

        <main
          id="main-content"
          className="flex-1 overflow-y-auto overflow-x-hidden"
          role="main"
        >
          <div className="mx-auto flex min-h-full w-full max-w-[var(--content-max-width)] flex-col px-4 py-5 md:px-[var(--page-gutter)] md:py-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
