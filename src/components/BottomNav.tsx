'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dumbbell, TrendingUp, Utensils, Scale } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Workout', icon: Dumbbell },
  { href: '/exercises', label: 'Charts', icon: TrendingUp },
  { href: '/macros', label: 'Macros', icon: Utensils },
  { href: '/weight', label: 'Weight', icon: Scale },
];

export function BottomNav() {
  const pathname = usePathname();

  if (pathname?.startsWith('/login') || pathname?.startsWith('/auth')) {
    return null;
  }

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-slate-950/95 backdrop-blur-md pb-safe"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === '/'
              ? pathname === '/'
              : pathname === href || pathname?.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors active:scale-95',
                isActive
                  ? 'text-sky-400'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              <div
                className={cn(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-colors',
                  isActive ? 'bg-sky-500/15' : 'bg-transparent'
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
              </div>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
