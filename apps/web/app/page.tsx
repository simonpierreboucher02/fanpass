import Link from 'next/link';
import { Button, Card } from '@/components/ui';

const CHAINS = ['Base', 'Polygon', 'Ethereum', 'Arbitrum', 'Optimism'];

export default function Home() {
  return (
    <div className="space-y-20">
      {/* Hero */}
      <section className="pt-10 text-center">
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-muted)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
          Payments settled in USDC — no card processors
        </div>
        <h1 className="mx-auto max-w-3xl text-balance text-5xl font-semibold leading-tight tracking-tight">
          The modern way for creators to earn,{' '}
          <span className="text-[var(--color-brand)]">paid in USDC.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-[var(--color-muted)]">
          Launch membership tiers, publish exclusive content, and get paid
          directly on-chain. Fans subscribe in seconds and unlock access
          instantly.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link href="/register">
            <Button className="px-5 py-3 text-base">Start creating</Button>
          </Link>
          <Link href="/johncreator">
            <Button variant="outline" className="px-5 py-3 text-base">
              See a live profile
            </Button>
          </Link>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {CHAINS.map((c) => (
            <span
              key={c}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm text-[var(--color-muted)]"
            >
              {c}
            </span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: 'Own your audience',
            body: 'Your fans, content, pricing, and tiers belong to you. FanPass is just the infrastructure layer.',
          },
          {
            title: 'Instant on-chain access',
            body: 'Payments are verified directly on-chain. Memberships activate automatically once a transfer confirms.',
          },
          {
            title: 'Global & low-fee',
            body: 'No banks or gateways. Accept USDC across five networks with a censorship-resistant payment rail.',
          },
        ].map((f) => (
          <Card key={f.title} className="p-6">
            <h3 className="text-lg font-medium">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
              {f.body}
            </p>
          </Card>
        ))}
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-center text-2xl font-semibold tracking-tight">
          Subscribe in four steps
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {[
            ['1', 'Pick a tier', 'Choose a membership on a creator profile.'],
            ['2', 'Get a request', 'We generate a USDC payment request.'],
            ['3', 'Send USDC', 'Pay from any wallet on a supported chain.'],
            ['4', 'Unlock', 'Access activates automatically on confirmation.'],
          ].map(([n, t, b]) => (
            <Card key={n} className="p-5">
              <div className="mb-3 grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-surface-2)] text-sm font-semibold text-[var(--color-brand)]">
                {n}
              </div>
              <div className="font-medium">{t}</div>
              <p className="mt-1 text-sm text-[var(--color-muted)]">{b}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
