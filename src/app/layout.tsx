import type { Metadata, Viewport } from 'next';
import { Inter, Fraunces } from 'next/font/google';
import { BottomNav } from '@/components/BottomNav';
import './globals.css';

const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const display = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  style: ['normal', 'italic'],
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'Gym Overload Tracker',
  description:
    'Fast mobile progressive overload, AI macros, and body weight tracker.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Overload',
  },
  icons: {
    icon: '/icon-192.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a0a0a',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${sans.variable} ${display.variable}`}>
      <body className="min-h-dvh bg-neutral-950 text-neutral-50 antialiased">
        <div className="mx-auto min-h-dvh max-w-lg pb-24">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}
