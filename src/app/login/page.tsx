'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Dumbbell, ShieldCheck, AlertTriangle } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

function LoginContent() {
  const searchParams = useSearchParams();
  const authError = searchParams.get('error');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    authError === 'auth_failed'
      ? 'Google sign-in failed or was cancelled. Please try again.'
      : null
  );

  const configured = isSupabaseConfigured();

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    if (!configured) {
      setErrorMessage(
        'Add your NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local first.'
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to start Google sign-in.'
      );
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-black px-5 py-10">
      <div className="w-full max-w-sm space-y-6 rounded-3xl border border-neutral-800/80 bg-neutral-950 p-7 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-neutral-950">
            <Dumbbell className="h-7 w-7" strokeWidth={2.25} />
          </div>
          <p className="eyebrow mt-5">Progressive Overload</p>
          <h1 className="mt-1.5 font-display text-4xl italic tracking-tight text-neutral-50">
            Gym Overload
          </h1>
          <p className="mt-2.5 text-sm font-light text-neutral-400">
            Fast progressive overload, AI macros, and body weight tracking.
          </p>
        </div>

        {!configured && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-xs text-amber-200">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Supabase Credentials Needed</span>
            </div>
            <p className="mt-1 leading-relaxed text-amber-200/90">
              Your <code className="rounded bg-neutral-950 px-1 py-0.5">.env.local</code> still has placeholder values. Fill in your Supabase URL, Anon Key, and Gemini API Key, then restart{' '}
              <code className="rounded bg-neutral-950 px-1 py-0.5">npm run dev</code>.
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-2xl bg-neutral-50 px-4 py-3.5 text-sm font-bold text-neutral-950 shadow-lg transition hover:bg-white active:scale-[0.98] disabled:opacity-60"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          {loading ? 'Redirecting to Google...' : 'Sign in with Google'}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          <span>Protected by single-user Supabase RLS</span>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center text-sm text-neutral-400">
          Loading...
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
