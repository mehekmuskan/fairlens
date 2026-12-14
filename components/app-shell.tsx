'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FileText, Info, LayoutDashboard, ScanSearch, Upload } from 'lucide-react'
import { BackendStatus } from '@/components/backend-status'
import { cn } from '@/lib/utils'

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/upload', label: 'New analysis', icon: Upload },
  { href: '/reports', label: 'Reports', icon: FileText },
  { href: '/about', label: 'About FairLens', icon: Info },
]

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/'
  return pathname.startsWith(href)
}

function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#A855F7] text-white shadow-lg shadow-primary/25 transition-transform duration-200 group-hover:scale-105">
        <ScanSearch className="size-4.5" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-base font-semibold tracking-tight text-foreground">FairLens</span>
        <span className="text-xs text-muted-foreground">Bias &amp; fairness inspector</span>
      </span>
    </Link>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col gap-8 border-r border-sidebar-border bg-sidebar/85 px-4 py-6 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="px-2">
          <Logo />
        </div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1.5">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all duration-150 hover:bg-white/[0.04] hover:text-foreground',
                  active &&
                    'bg-gradient-to-r from-[#8B5CF6]/20 to-[#A855F7]/10 text-foreground ring-1 ring-primary/30 shadow-sm shadow-primary/10',
                )}
              >
                <Icon className={cn('size-4', active && 'text-primary')} aria-hidden="true" />
                {label}
              </Link>
            )
          })}
        </nav>
        <BackendStatus />
      </aside>

      <header className="sticky top-0 z-20 flex flex-col gap-3 border-b border-border bg-secondary/90 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between">
          <Logo />
          <BackendStatus compact />
        </div>
        <nav aria-label="Main" className="-mx-1 flex gap-1.5 overflow-x-auto">
          {navItems.map(({ href, label }) => {
            const active = isActive(pathname, href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors',
                  active && 'bg-primary/20 text-foreground ring-1 ring-primary/30',
                )}
              >
                {label}
              </Link>
            )
          })}
        </nav>
      </header>

      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  )
}
