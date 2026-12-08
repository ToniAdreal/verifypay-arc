import React, { useState, useCallback } from 'react'
import { useAccount, useSwitchChain } from 'wagmi'
import { ChainBar, ConnectPill } from './components/ChainBar'
import { ContractBar } from './components/ContractBar'
import { PayerPanel } from './components/PayerPanel'
import { VerifierPanel } from './components/VerifierPanel'
import { ReleasePanel } from './components/ReleasePanel'
import { RefundPanel } from './components/RefundPanel'
import { EscrowTable } from './components/EscrowTable'
import { ActivityLog } from './components/ActivityLog'
import type { LogEntry } from './types'

// ── Per-chain canonical contract addresses ────────────────────────────────────
export const CHAIN_DEFAULTS: Record<number, `0x${string}`> = {
  5042002: '0x82842c7df122d8d4a5e37f0e46404e42a251f6ee', // Arc Testnet (hardened v2)
  5042:    '0x3622FfDCFE88c542aB1203a00282e128159edDE7', // Arc Mainnet
}

const ARC_TESTNET_ID = 5042002
const ARC_MAINNET_ID = 5042

// ── Parse URL params once ─────────────────────────────────────────────────────
function parseUrlParams(): { chainId: number; contract?: `0x${string}` } {
  const p = new URLSearchParams(window.location.search)
  const net = p.get('net')
  const contract = p.get('contract')
  const chainId = net === 'arcMainnet' ? ARC_MAINNET_ID : ARC_TESTNET_ID
  const addr = contract?.match(/^0x[0-9a-fA-F]{40}$/) ? (contract as `0x${string}`) : undefined
  return { chainId, contract: addr }
}

let _logId = 0

export default function App() {
  const { chainId: walletChainId, isConnected } = useAccount()
  const { switchChain } = useSwitchChain()

  // ── Selected network ──────────────────────────────────────────────────────
  // `userPick` tracks what the user last clicked in the chain bar (or the URL
  // param). It is undefined until the user makes an explicit choice.
  // The effective chain is: wallet chain (if Arc) > userPick > URL default.
  // This avoids setState-in-effect by deriving the value during render.
  const [urlInit] = useState(parseUrlParams)
  const [userPick, setUserPick] = useState<number | undefined>(undefined)

  const walletIsArc = walletChainId === ARC_TESTNET_ID || walletChainId === ARC_MAINNET_ID
  const selectedChainId: number = (walletIsArc ? walletChainId : undefined) ?? userPick ?? urlInit.chainId

  // When the user clicks the chain selector, record their choice AND switch wallet.
  function handleSelectChain(id: number) {
    setUserPick(id)
    if (isConnected) switchChain({ chainId: id })
  }

  // ── Contract address ──────────────────────────────────────────────────────
  const [contractOverride, setContractOverride] = useState<`0x${string}` | undefined>(
    urlInit.contract
  )

  // Clear a known-default override when the chain changes, so the new chain's
  // default takes over automatically.
  const [prevChain, setPrevChain] = useState(selectedChainId)
  if (selectedChainId !== prevChain) {
    setPrevChain(selectedChainId)
    if (contractOverride) {
      const isKnownDefault = Object.values(CHAIN_DEFAULTS).some(
        (a) => a.toLowerCase() === contractOverride.toLowerCase()
      )
      if (isKnownDefault) setContractOverride(undefined)
    }
  }

  const effectiveAddress: `0x${string}` =
    contractOverride ?? CHAIN_DEFAULTS[selectedChainId] ?? CHAIN_DEFAULTS[ARC_TESTNET_ID]

  const isMainnet = selectedChainId === ARC_MAINNET_ID

  // ── Activity log ──────────────────────────────────────────────────────────
  const [log, setLog] = useState<LogEntry[]>([])
  const [lastEscrowId, setLastEscrowId] = useState<bigint | undefined>()

  const addLog = useCallback((entry: Omit<LogEntry, 'id' | 'ts'>) => {
    setLog((prev) => [...prev, { ...entry, id: ++_logId, ts: Date.now() }])
  }, [])

  return (
    <div className="min-h-dvh" style={{ background: 'var(--bg)' }}>
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between">
          <img src={`${import.meta.env.BASE_URL}brand/lockup.png`} alt="VerifyPay" className="h-8 md:h-9 w-auto" />
          <ConnectPill />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 md:px-8 py-8 flex flex-col gap-8">
        {/* Network + contract */}
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex items-center gap-3">
            <ChainBar selectedChainId={selectedChainId} onSelectChain={handleSelectChain} showConnect={false} />
            {isMainnet && (
              <span className="rounded-md border border-[var(--border-strong)] px-2 py-1 text-[11px] font-semibold tracking-widest text-[var(--ink-2)] uppercase">
                Mainnet
              </span>
            )}
          </div>
          <div className="md:flex-1 md:max-w-xl">
            <ContractBar
              contractAddress={effectiveAddress}
              selectedChainId={selectedChainId}
              onAddressChange={(addr) => setContractOverride(addr)}
            />
          </div>
        </div>

        {/* Title + escrows */}
        <section className="flex flex-col gap-3">
          <h1 className="display text-4xl md:text-5xl font-semibold text-[var(--ink)]">Escrows</h1>
          <p className="text-sm text-[var(--muted)] max-w-3xl">
            USDC escrow with verification. Funds release to the payee only when a verifier signs a PASS. After expiry, the payer can refund.
            {isMainnet && ' Mainnet transactions use real USDC and are irreversible.'}
          </p>
          <EscrowTable contractAddress={effectiveAddress} selectedChainId={selectedChainId} />
        </section>

        {/* Actions */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <PayerPanel
            contractAddress={effectiveAddress}
            selectedChainId={selectedChainId}
            addLog={addLog}
            onEscrowCreated={(id) => setLastEscrowId(id)}
          />
          <ReleasePanel
            contractAddress={effectiveAddress}
            selectedChainId={selectedChainId}
            addLog={addLog}
            prefillEscrowId={lastEscrowId}
          />
          <RefundPanel
            contractAddress={effectiveAddress}
            selectedChainId={selectedChainId}
            addLog={addLog}
            prefillEscrowId={lastEscrowId}
          />
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="lg:col-span-2">
            <VerifierPanel
              contractAddress={effectiveAddress}
              selectedChainId={selectedChainId}
              prefillEscrowId={lastEscrowId}
            />
          </div>
          <ActivityLog entries={log} />
        </section>
      </main>
    </div>
  )
}
