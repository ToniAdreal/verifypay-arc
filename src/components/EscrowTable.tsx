/**
 * Live escrow table — reads from the selected chain with no wallet required.
 * Shows: id, payer, payee, verifier, amount, deadline, status, deliverableHash.
 */
import React from 'react'
import { useReadContract, useReadContracts } from 'wagmi'
import { formatUnits } from 'viem'
import { ExternalLink } from 'lucide-react'
import { ESCROW_ABI } from '../escrow-abi'
import { STATUS_LABELS, STATUS_COLORS } from '../types'
import { explorerAddr, explorerTx } from '../chains'

interface Props {
  contractAddress: string
  selectedChainId: number
}

interface EscrowRow {
  id: number
  payer: string
  payee: string
  verifier: string
  amount: bigint
  deadline: bigint
  workSpecHash: string
  deliverableHash: string
  status: number
}

const ZERO_HASH = '0x0000000000000000000000000000000000000000000000000000000000000000'

export function EscrowTable({ contractAddress, selectedChainId }: Props) {
  const { data: nextId } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: ESCROW_ABI,
    functionName: 'nextEscrowId',
    chainId: selectedChainId,
    query: { enabled: !!contractAddress, refetchInterval: 5000 },
  })

  const count = nextId ? Number(nextId) - 1 : 0
  const ids = Array.from({ length: count }, (_, i) => i + 1)

  const calls = ids.map((id) => ({
    address: contractAddress as `0x${string}`,
    abi: ESCROW_ABI,
    functionName: 'getEscrow' as const,
    args: [BigInt(id)] as [bigint],
    chainId: selectedChainId,
  }))

  const { data: results } = useReadContracts({
    contracts: calls,
    query: { enabled: count > 0, refetchInterval: 6000 },
  })

  const escrows: EscrowRow[] = (results ?? []).flatMap((r, i) => {
    if (r.status !== 'success' || !r.result) return []
    const e = r.result as {
      payer: string; payee: string; verifier: string
      amount: bigint; deadline: bigint; status: number
      workSpecHash: string; deliverableHash: string
    }
    return [{
      id: ids[i],
      payer: e.payer,
      payee: e.payee,
      verifier: e.verifier,
      amount: e.amount,
      deadline: e.deadline,
      workSpecHash: e.workSpecHash,
      deliverableHash: e.deliverableHash,
      status: e.status,
    }]
  })

  const escrowRows = React.useMemo(() => {
    const now = performance.timeOrigin + performance.now()
    return escrows.map((e) => ({
      ...e,
      deadlineDate: new Date(Number(e.deadline) * 1000),
      expired: Number(e.deadline) * 1000 < now,
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results])

  const addrUrl = (addr: string) => explorerAddr(selectedChainId, addr)
  // explorerTx is available for future use; suppress unused-var by referencing it
  void explorerTx

  const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`
  const AddrLink = ({ a }: { a: string }) => (
    <a href={addrUrl(a)} target="_blank" rel="noopener" className="mono text-[var(--ink-2)] hover:text-[var(--ink)] inline-flex items-center gap-1">
      {short(a)}
      <ExternalLink size={9} />
    </a>
  )
  const hashOf = (h: string) => (h && h !== ZERO_HASH ? `${h.slice(0, 10)}…${h.slice(-6)}` : '—')

  return (
    <div className="flex flex-col gap-2">
      {count === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] py-8 text-center text-sm text-[var(--muted)]">No escrows yet</div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block rounded-2xl border border-[var(--border)] overflow-hidden">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left text-[var(--ink-2)] border-b border-[var(--border)]">
                  <th className="px-5 py-3 font-medium">ID</th>
                  <th className="px-3 py-3 font-medium">Payer</th>
                  <th className="px-3 py-3 font-medium">Payee</th>
                  <th className="px-3 py-3 font-medium text-right">Amount (USDC)</th>
                  <th className="px-3 py-3 font-medium">Expiry</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {escrowRows.map((e) => (
                  <tr key={e.id} className="border-b border-[var(--border)] last:border-0 align-top">
                    <td className="px-5 py-3 tabular-nums mono">#{e.id}</td>
                    <td className="px-3 py-3"><AddrLink a={e.payer} /></td>
                    <td className="px-3 py-3">
                      <AddrLink a={e.payee} />
                      <div className="text-[11px] text-[var(--subtle)] mt-0.5">verifier <span className="mono">{short(e.verifier)}</span></div>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-right whitespace-nowrap">{formatUnits(e.amount, 6)}</td>
                    <td className={`px-3 py-3 tabular-nums whitespace-nowrap ${e.expired && e.status === 1 ? 'text-[var(--danger)]' : 'text-[var(--ink-2)]'}`}>
                      {e.deadlineDate.toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`font-medium ${STATUS_COLORS[e.status]}`}>{STATUS_LABELS[e.status] ?? '?'}</span>
                      {e.status === 2 && <div className="mono text-[11px] text-[var(--subtle)] mt-0.5" title={e.deliverableHash}>{hashOf(e.deliverableHash)}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden flex flex-col gap-3">
            {escrowRows.map((e) => (
              <div key={e.id} className="rounded-2xl border border-[var(--border)] p-4 flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="mono">#{e.id}</span>
                  <span className={`font-medium ${STATUS_COLORS[e.status]}`}>{STATUS_LABELS[e.status] ?? '?'}</span>
                </div>
                <div className="text-xl tabular-nums font-semibold">{formatUnits(e.amount, 6)} <span className="text-sm font-normal text-[var(--muted)]">USDC</span></div>
                <div className="flex justify-between text-[var(--muted)]"><span>Payer</span><AddrLink a={e.payer} /></div>
                <div className="flex justify-between text-[var(--muted)]"><span>Payee</span><AddrLink a={e.payee} /></div>
                <div className="flex justify-between text-[var(--muted)]"><span>Verifier</span><AddrLink a={e.verifier} /></div>
                <div className="flex justify-between text-[var(--muted)]"><span>Expiry</span><span className="tabular-nums text-[var(--ink-2)]">{e.deadlineDate.toLocaleString()}</span></div>
              </div>
            ))}
          </div>
        </>
      )}
      <span className="text-xs text-[var(--subtle)] tabular-nums">{count} total</span>
    </div>
  )
}
