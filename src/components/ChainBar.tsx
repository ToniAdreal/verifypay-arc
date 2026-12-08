/**
 * Chain selector (Testnet | Mainnet segmented control) and wallet connect pill.
 */
import React from 'react'
import { ConnectKitButton } from 'connectkit'
import { arcTestnet, arcMainnet } from '../chains'

const CHAINS = [arcTestnet, arcMainnet]

interface Props {
  selectedChainId: number
  onSelectChain: (id: number) => void
  showConnect?: boolean
}

export function ChainBar({ selectedChainId, onSelectChain, showConnect = true }: Props) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="seg">
        {CHAINS.map((c) => {
          const active = selectedChainId === c.id
          return (
            <button
              key={c.id}
              data-active={active}
              onClick={() => !active && onSelectChain(c.id)}
            >
              {c.testnet ? 'Testnet' : 'Mainnet'}
            </button>
          )
        })}
      </div>
      {showConnect && <ConnectPill />}
    </div>
  )
}

export function ConnectPill() {
  return (
    <ConnectKitButton.Custom>
      {({ isConnected, show, truncatedAddress }) => (
        <button className="pill" onClick={show}>
          {isConnected ? truncatedAddress : 'Connect Wallet'}
        </button>
      )}
    </ConnectKitButton.Custom>
  )
}
