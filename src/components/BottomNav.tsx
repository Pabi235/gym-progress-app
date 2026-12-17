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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-800/80 bg-black/95 backdrop-blur-md pb-safe"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4">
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
                'relative flex flex-col items-center justify-center gap-1.5 py-3 text-[11px] transition-colors active:scale-95',
                isActive
                  ? 'font-semibold text-brand-500'
                  : 'font-medium text-neutral-500 hover:text-neutral-300'
              )}
            >
              {/* Strava-style top tick instead of a filled pill */}
              <span
                className={cn(
                  'absolute top-0 h-[2.5px] w-7 rounded-full transition-colors',
                  isActive ? 'bg-brand-500' : 'bg-transparent'
                )}
              />
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.6} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
