'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Chain, PaymentRequest, PaymentView } from '@/lib/types';
import { Badge, Button, Card, Input, Label } from '@/components/ui';

function statusTone(status: string) {
  if (status === 'confirmed') return 'success' as const;
  if (status === 'expired' || status === 'failed') return 'warn' as const;
  return 'muted' as const;
}

function SubscribeInner() {
  const params = useSearchParams();
  const tierId = params.get('tier') ?? '';
  const handle = params.get('handle') ?? '';
  const { user, loading: authLoading } = useAuth();

  const [chains, setChains] = useState<Chain[]>([]);
  const [chainId, setChainId] = useState<number | null>(null);
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const [txHash, setTxHash] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Chain[]>('/payments/chains', { auth: false })
      .then((c) => {
        setChains(c);
        setChainId(c[0]?.chainId ?? null);
      })
      .catch(() => setError('Could not load chains'));
  }, []);

  // Poll payment status once a request exists and isn't final.
  useEffect(() => {
    if (!request) return;
    const id = setInterval(async () => {
      try {
        const p = await api<PaymentView>(`/payments/${request.paymentId}`);
        setPayment(p);
        if (['confirmed', 'expired', 'failed'].includes(p.status)) {
          clearInterval(id);
        }
      } catch {
        /* keep polling */
      }
    }, 5000);
    return () => clearInterval(id);
  }, [request]);

  if (authLoading) return <p className="text-[var(--color-muted)]">Loading…</p>;
  if (!user)
    return (
      <Card className="mx-auto max-w-md p-6 text-center">
        <p>Please log in to subscribe.</p>
        <Link href="/login">
          <Button className="mt-4">Log in</Button>
        </Link>
      </Card>
    );

  async function createRequest() {
    if (!chainId) return;
    setBusy(true);
    setError('');
    try {
      const req = await api<PaymentRequest>('/payments/request', {
        method: 'POST',
        body: { tierId, chainId },
      });
      setRequest(req);
      setPayment(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create request');
    } finally {
      setBusy(false);
    }
  }

  async function submitTx() {
    if (!request) return;
    setBusy(true);
    setError('');
    try {
      const p = await api<PaymentView>(`/payments/${request.paymentId}/submit`, {
        method: 'POST',
        body: { txHash },
      });
      setPayment(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setBusy(false);
    }
  }

  const status = payment?.status ?? request?.status;
  const confirmed = payment?.status === 'confirmed';

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Subscribe</h1>
        <p className="text-sm text-[var(--color-muted)]">
          {handle ? <>to @{handle}</> : null} — pay with USDC on your preferred network.
        </p>
      </div>

      {!request ? (
        <Card className="space-y-4 p-6">
          <div>
            <Label>Network</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {chains.map((c) => (
                <button
                  key={c.chainId}
                  onClick={() => setChainId(c.chainId)}
                  className={`rounded-xl border px-3 py-2 text-sm transition-colors ${
                    chainId === c.chainId
                      ? 'border-[var(--color-brand)] bg-[var(--color-surface-2)]'
                      : 'border-[var(--color-border)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button onClick={createRequest} disabled={busy || !chainId} className="w-full">
            {busy ? 'Generating…' : 'Generate payment request'}
          </Button>
        </Card>
      ) : (
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--color-muted)]">Status</span>
            <Badge tone={statusTone(status ?? 'pending')}>{status}</Badge>
          </div>

          <div className="space-y-3 rounded-xl bg-[var(--color-surface-2)] p-4 text-sm">
            <Row label="Amount" value={`${request.amountUsdc} USDC`} />
            <Row label="Network" value={request.chainName} />
            <Row label="Token (USDC)" value={request.tokenAddress} mono />
            <Row label="Send to" value={request.payToAddress} mono />
          </div>

          <p className="text-xs text-[var(--color-muted)]">
            Send exactly {request.amountUsdc} USDC to the address above on{' '}
            {request.chainName}. We detect the payment automatically — or paste your
            transaction hash to verify instantly.
          </p>

          {!confirmed && (
            <div className="space-y-2">
              <Label>Transaction hash (optional)</Label>
              <Input
                value={txHash}
                onChange={(e) => setTxHash(e.target.value)}
                placeholder="0x…"
              />
              <Button
                variant="outline"
                onClick={submitTx}
                disabled={busy || txHash.length < 66}
                className="w-full"
              >
                {busy ? 'Verifying…' : 'Verify transaction'}
              </Button>
            </div>
          )}

          {payment && payment.status === 'detected' && (
            <p className="text-sm text-[var(--color-muted)]">
              Payment detected — {payment.confirmations} confirmations. Waiting for
              finality…
            </p>
          )}

          {confirmed && (
            <div className="rounded-xl bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] p-4 text-center">
              <p className="font-medium text-[var(--color-accent)]">
                🎉 Membership active!
              </p>
              <Link href={handle ? `/${handle}` : '/dashboard'}>
                <Button className="mt-3">
                  {handle ? 'Back to profile' : 'Go to dashboard'}
                </Button>
              </Link>
            </div>
          )}

          {error && <p className="text-sm text-red-400">{error}</p>}
        </Card>
      )}
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[var(--color-muted)]">{label}</span>
      <span className={`text-right ${mono ? 'font-mono text-xs break-all' : ''}`}>
        {value}
      </span>
    </div>
  );
}

export default function SubscribePage() {
  return (
    <Suspense fallback={<p className="text-[var(--color-muted)]">Loading…</p>}>
      <SubscribeInner />
    </Suspense>
  );
}
