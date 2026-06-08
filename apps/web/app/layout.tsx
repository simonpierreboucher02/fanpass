import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { Nav } from '@/components/nav';

export const metadata: Metadata = {
  title: 'FanPass — USDC creator subscriptions',
  description:
    'Monetize your audience with direct USDC subscriptions. No card processors, instant on-chain access.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Nav />
          <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
          <footer className="border-t border-[var(--color-border)] py-8 text-center text-sm text-[var(--color-muted)]">
            FanPass.dev — creator-first subscriptions, settled in USDC.
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
