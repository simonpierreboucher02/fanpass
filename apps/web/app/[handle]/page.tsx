'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { CreatorProfile, PublicPost } from '@/lib/types';
import { Badge, Button, Card } from '@/components/ui';

export default function CreatorPage() {
  const params = useParams<{ handle: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const handle = decodeURIComponent(params.handle).replace(/^@/, '');

  const [profile, setProfile] = useState<CreatorProfile | null>(null);
  const [feed, setFeed] = useState<PublicPost[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const p = await api<CreatorProfile>(`/creators/@${handle}`, { auth: false });
        if (!active) return;
        setProfile(p);
        try {
          const f = await api<PublicPost[]>(`/posts/feed/@${handle}`);
          if (active) setFeed(f);
        } catch {
          if (active) setFeed(p.posts);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Not found');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [handle, user]);

  if (loading) return <p className="text-[var(--color-muted)]">Loading…</p>;
  if (error || !profile)
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-semibold">Creator not found</h1>
        <p className="mt-2 text-[var(--color-muted)]">@{handle} doesn’t exist.</p>
      </div>
    );

  function subscribe(tierId: string) {
    if (!user) {
      router.push('/login');
      return;
    }
    router.push(`/subscribe?tier=${tierId}&handle=${handle}`);
  }

  return (
    <div className="space-y-8">
      {/* Banner + identity */}
      <div>
        <div
          className="h-40 w-full rounded-2xl border border-[var(--color-border)] bg-gradient-to-br from-[var(--color-brand)]/30 to-[var(--color-surface-2)]"
          style={
            profile.bannerUrl
              ? { backgroundImage: `url(${profile.bannerUrl})`, backgroundSize: 'cover' }
              : undefined
          }
        />
        <div className="-mt-10 flex items-end gap-4 px-2">
          <div className="grid h-20 w-20 place-items-center rounded-2xl border-4 border-[var(--color-bg)] bg-[var(--color-surface-2)] text-2xl font-semibold">
            {(profile.displayName ?? profile.username).charAt(0).toUpperCase()}
          </div>
          <div className="pb-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {profile.displayName ?? profile.username}
            </h1>
            <p className="text-sm text-[var(--color-muted)]">
              @{profile.username} · {profile.subscriberCount} subscribers
            </p>
          </div>
        </div>
        {profile.bio && (
          <p className="mt-4 max-w-2xl px-2 text-[var(--color-muted)]">{profile.bio}</p>
        )}
      </div>

      {/* Tiers */}
      <section>
        <h2 className="mb-3 text-lg font-medium">Membership tiers</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {profile.tiers.length === 0 && (
            <p className="text-sm text-[var(--color-muted)]">No tiers yet.</p>
          )}
          {profile.tiers.map((tier) => (
            <Card key={tier.id} className="flex flex-col p-6">
              <div className="font-medium">{tier.name}</div>
              <div className="mt-1 text-2xl font-semibold">
                {tier.monthlyPriceUsdc}{' '}
                <span className="text-sm font-normal text-[var(--color-muted)]">
                  USDC / mo
                </span>
              </div>
              {tier.description && (
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  {tier.description}
                </p>
              )}
              <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                {tier.benefits.map((b, i) => (
                  <li key={i} className="flex items-center gap-2 text-[var(--color-muted)]">
                    <span className="text-[var(--color-accent)]">✓</span> {b}
                  </li>
                ))}
              </ul>
              <Button className="mt-5 w-full" onClick={() => subscribe(tier.id)}>
                Subscribe
              </Button>
            </Card>
          ))}
        </div>
      </section>

      {/* Feed */}
      <section>
        <h2 className="mb-3 text-lg font-medium">Posts</h2>
        <div className="space-y-3">
          {feed.length === 0 && (
            <p className="text-sm text-[var(--color-muted)]">No posts yet.</p>
          )}
          {feed.map((post) => (
            <Card key={post.id} className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-medium">{post.title}</h3>
                {post.visibility === 'public' ? (
                  <Badge tone="muted">Public</Badge>
                ) : post.locked ? (
                  <Badge tone="warn">🔒 Members</Badge>
                ) : (
                  <Badge tone="success">Unlocked</Badge>
                )}
              </div>
              {post.locked ? (
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  Subscribe to unlock this {post.type} post.
                </p>
              ) : (
                post.content && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--color-muted)]">
                    {post.content}
                  </p>
                )
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
