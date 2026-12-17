import type { Metadata, Viewport } from 'next';
import { BottomNav } from '@/components/BottomNav';
import './globals.css';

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
  themeColor: '#020617',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-slate-950 text-slate-100 antialiased">
        <div className="mx-auto min-h-dvh max-w-lg pb-24">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}
