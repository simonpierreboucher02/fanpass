'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Tier } from '@/lib/types';
import { Badge, Button, Card, Input, Label } from '@/components/ui';

interface Analytics {
  revenue: { lifetimeUsdc: number; last30dUsdc: number; last7dUsdc: number; paymentCount: number };
  subscribers: { active: number; expired: number; newLast30d: number; churnRate: number };
}

export default function StudioPage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const [isCreator, setIsCreator] = useState<boolean | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    api('/creators/me')
      .then(() => setIsCreator(true))
      .catch(() => setIsCreator(false));
  }, [user]);

  if (loading || !user || isCreator === null)
    return <p className="text-[var(--color-muted)]">Loading…</p>;

  return isCreator ? (
    <CreatorStudio />
  ) : (
    <BecomeCreator onDone={() => { setIsCreator(true); refreshUser(); }} />
  );
}

function BecomeCreator({ onDone }: { onDone: () => void }) {
  const [bio, setBio] = useState('');
  const [wallet, setWallet] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/creators/become', {
        method: 'POST',
        body: { bio: bio || undefined, walletAddress: wallet || undefined },
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">
        Become a creator
      </h1>
      <p className="mb-6 text-sm text-[var(--color-muted)]">
        Set up your profile and payout wallet to start earning in USDC.
      </p>
      <Card className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label>Bio</Label>
            <Input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell fans what you make" />
          </div>
          <div>
            <Label>Payout wallet (USDC)</Label>
            <Input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="0x…" />
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Required before you can publish tiers. You can change it later.
            </p>
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Setting up…' : 'Create creator profile'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

function CreatorStudio() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [tiers, setTiers] = useState<Tier[]>([]);

  const reload = useCallback(() => {
    api<Analytics>('/creators/me/analytics').then(setAnalytics).catch(() => {});
    api<Tier[]>('/tiers/mine').then(setTiers).catch(() => {});
  }, []);

  useEffect(() => reload(), [reload]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Creator studio</h1>
        {user && (
          <Link href={`/${user.username}`}>
            <Button variant="outline">View public profile</Button>
          </Link>
        )}
      </div>

      {/* Analytics */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Lifetime revenue" value={`${analytics?.revenue.lifetimeUsdc ?? 0} USDC`} />
        <Stat label="Last 30 days" value={`${analytics?.revenue.last30dUsdc ?? 0} USDC`} />
        <Stat label="Active subscribers" value={`${analytics?.subscribers.active ?? 0}`} />
        <Stat label="Churn rate" value={`${((analytics?.subscribers.churnRate ?? 0) * 100).toFixed(1)}%`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <TierManager tiers={tiers} onChange={reload} />
        <PostComposer tiers={tiers} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-5">
      <div className="text-sm text-[var(--color-muted)]">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </Card>
  );
}

function TierManager({ tiers, onChange }: { tiers: Tier[]; onChange: () => void }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [benefits, setBenefits] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/tiers', {
        method: 'POST',
        body: {
          name,
          monthlyPriceUsdc: Number(price),
          benefits: benefits
            ? benefits.split(',').map((b) => b.trim()).filter(Boolean)
            : undefined,
        },
      });
      setName('');
      setPrice('');
      setBenefits('');
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6">
      <h2 className="mb-3 text-lg font-medium">Tiers</h2>
      <div className="mb-4 space-y-2">
        {tiers.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between rounded-xl bg-[var(--color-surface-2)] px-4 py-2.5 text-sm"
          >
            <span>{t.name}</span>
            <span className="flex items-center gap-2">
              {!t.isActive && <Badge tone="muted">inactive</Badge>}
              <span className="font-medium">{t.monthlyPriceUsdc} USDC</span>
            </span>
          </div>
        ))}
        {tiers.length === 0 && (
          <p className="text-sm text-[var(--color-muted)]">No tiers yet.</p>
        )}
      </div>
      <form onSubmit={create} className="space-y-3 border-t border-[var(--color-border)] pt-4">
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="Tier name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input
            placeholder="Price (USDC)"
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </div>
        <Input
          placeholder="Benefits, comma separated"
          value={benefits}
          onChange={(e) => setBenefits(e.target.value)}
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Creating…' : 'Add tier'}
        </Button>
      </form>
    </Card>
  );
}

function PostComposer({ tiers }: { tiers: Tier[] }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'subscriber' | 'tier'>('public');
  const [tierId, setTierId] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api('/posts', {
        method: 'POST',
        body: {
          title,
          content,
          type: 'markdown',
          visibility,
          tierId: visibility === 'tier' ? tierId : undefined,
        },
      });
      setTitle('');
      setContent('');
      setMsg('Post published!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6">
      <h2 className="mb-3 text-lg font-medium">New post</h2>
      <form onSubmit={publish} className="space-y-3">
        <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <textarea
          placeholder="Write something…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--color-muted)] focus:border-[var(--color-brand)]"
        />
        <div className="flex gap-2">
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as typeof visibility)}
            className="flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2.5 text-sm"
          >
            <option value="public">Public</option>
            <option value="subscriber">Subscribers</option>
            <option value="tier">Specific tier</option>
          </select>
          {visibility === 'tier' && (
            <select
              value={tierId}
              onChange={(e) => setTierId(e.target.value)}
              className="flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2.5 text-sm"
              required
            >
              <option value="">Select tier…</option>
              {tiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        {msg && <p className="text-sm text-[var(--color-accent)]">{msg}</p>}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Publishing…' : 'Publish'}
        </Button>
      </form>
    </Card>
  );
}
