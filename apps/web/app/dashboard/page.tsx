'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { PaymentView, Subscription } from '@/lib/types';
import { Badge, Button, Card } from '@/components/ui';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [payments, setPayments] = useState<PaymentView[]>([]);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    api<Subscription[]>('/subscriptions/mine').then(setSubs).catch(() => {});
    api<PaymentView[]>('/payments/mine').then(setPayments).catch(() => {});
  }, [user]);

  if (loading || !user) return <p className="text-[var(--color-muted)]">Loading…</p>;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Hi, {user.username}
          </h1>
          <p className="text-sm text-[var(--color-muted)]">
            Manage your memberships and payments.
          </p>
        </div>
        {user.role === 'fan' && (
          <Link href="/studio">
            <Button>Become a creator</Button>
          </Link>
        )}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-medium">Your memberships</h2>
        {subs.length === 0 ? (
          <Card className="p-6 text-sm text-[var(--color-muted)]">
            No active memberships yet.{' '}
            <Link href="/johncreator" className="text-[var(--color-brand)]">
              Explore a creator →
            </Link>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {subs.map((s) => (
              <Card key={s.id} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{s.tier?.name ?? 'Tier'}</span>
                  <Badge tone={s.active ? 'success' : 'muted'}>
                    {s.active ? 'Active' : 'Expired'}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Renews / expires{' '}
                  {new Date(s.expiresAt).toLocaleDateString()}
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Payment history</h2>
        {payments.length === 0 ? (
          <Card className="p-6 text-sm text-[var(--color-muted)]">
            No payments yet.
          </Card>
        ) : (
          <Card className="divide-y divide-[var(--color-border)]">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-4 text-sm">
                <div>
                  <div className="font-medium">{p.amountUsdc} USDC</div>
                  <div className="text-xs text-[var(--color-muted)]">
                    chain {p.chainId} · {new Date(p.createdAt).toLocaleString()}
                  </div>
                </div>
                <Badge
                  tone={
                    p.status === 'confirmed'
                      ? 'success'
                      : p.status === 'pending' || p.status === 'detected'
                        ? 'muted'
                        : 'warn'
                  }
                >
                  {p.status}
                </Badge>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
