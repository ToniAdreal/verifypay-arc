/**
 * Refund panel. Only the payer can refund, and only after the escrow deadline.
 * Writes need a connected wallet on the selected chain.
 */
import React, { useState } from 'react'
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useSwitchChain } from 'wagmi'
import { Loader2 as Spin, CheckCircle2, AlertCircle, Wallet } from 'lucide-react'
import { ESCROW_ABI } from '../escrow-abi'
import { decodeEscrowError } from '../escrow-errors'
import { useDynamicFees } from '../hooks/useDynamicFees'
import type { LogEntry } from '../types'

interface Props {
  contractAddress: string
  selectedChainId: number
  addLog: (entry: Omit<LogEntry, 'id' | 'ts'>) => void
  prefillEscrowId?: bigint
}

export function RefundPanel({ contractAddress, selectedChainId, addLog, prefillEscrowId }: Props) {
  const { chainId: walletChainId, isConnected } = useAccount()
  const { switchChain } = useSwitchChain()
  const fees = useDynamicFees()
  const onCorrectChain = isConnected && walletChainId === selectedChainId

  const [idOverride, setIdOverride] = useState<string | undefined>()
  const escrowId = idOverride ?? prefillEscrowId?.toString() ?? ''
  const safeId = escrowId.match(/^\d+$/) ? BigInt(escrowId) : undefined

  const { writeContract: doRefund, data: refHash, isPending: refunding, error: refundErr } = useWriteContract()
  const { isLoading: refundConfirming, isSuccess: refundSuccess } = useWaitForTransactionReceipt({ hash: refHash })

  React.useEffect(() => {
    if (refundSuccess && refHash) {
      addLog({ kind: 'success', label: `Refunded escrow #${escrowId}`, txHash: refHash, chainId: selectedChainId })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refundSuccess])

  function handleRefund() {
    if (!onCorrectChain || !safeId) return
    doRefund({
      address: contractAddress as `0x${string}`,
      abi: ESCROW_ABI,
      functionName: 'refund',
      args: [safeId],
      maxFeePerGas: fees.maxFeePerGas,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
      chainId: selectedChainId,
    })
  }

  return (
    <div className="card flex flex-col gap-4">
      <div>
        <h2 className="display text-2xl font-semibold text-[var(--ink)]">Refund after expiry</h2>
        <p className="text-sm text-[var(--muted)] mt-1">
          After the escrow expiry time, the payer can refund the locked USDC back to their wallet.
        </p>
      </div>

      <label className="flex flex-col gap-1">
        <span className="label">Escrow ID</span>
        <input className="field tabular-nums" value={escrowId} onChange={(e) => setIdOverride(e.target.value)} placeholder="1" />
      </label>

      {!isConnected ? (
        <div className="flex items-center gap-2 text-xs text-[var(--muted)] rounded-lg border border-[var(--border)] px-3 py-2">
          <Wallet size={13} />
          Connect a wallet to refund escrows
        </div>
      ) : !onCorrectChain ? (
        <div className="flex items-center gap-2 text-xs text-[var(--danger)] rounded-lg border border-[var(--border)] px-3 py-2">
          <AlertCircle size={13} />
          Switch your wallet to the selected network
          <button className="ml-auto btn-ghost text-[11px] px-2 py-1" onClick={() => switchChain({ chainId: selectedChainId })}>
            Switch
          </button>
        </div>
      ) : (
        <button className="btn flex items-center justify-center gap-2" onClick={handleRefund} disabled={refunding || refundConfirming || !safeId}>
          {(refunding || refundConfirming) && <Spin size={13} className="animate-spin" />}
          {refundSuccess && <CheckCircle2 size={13} />}
          Refund (payer only)
        </button>
      )}

      {(refunding || refundConfirming) && (
        <p className="status-info">{refunding ? 'Waiting for wallet…' : 'Confirming refund…'}</p>
      )}
      {refundErr && <p className="status-error">{decodeEscrowError(refundErr)}</p>}
    </div>
  )
}
