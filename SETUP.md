# Setup

Step-by-step guide to get the contracts and frontend running locally.

## Prerequisites

- [Base's Foundry fork](https://github.com/base/base-anvil) installed, providing the `base-forge` and `base-cast` binaries (stock `forge`/`cast` cannot simulate the B20 precompiles).
- Node.js 20+.
- The `speedrun` Foundry keystore imported at `~/.foundry/keystores/speedrun`. Only needed for deploying — not for building, testing, or running the frontend against an existing deployment.

## 1. Contracts

```bash
cd contracts
make install    # no-op if lib/base-std is already vendored (it is, straight from the clone)
make build
```

Run the test suite. Two modes, both should pass:

```bash
make test        # in-process live precompiles (base-forge's --base mode, no network needed)
make test-fork    # forked against live Base Sepolia state
```

## 2. Deploy (optional — skip if a deployment already exists)

Deploying requires the `speedrun` keystore and its password, entered interactively — this step cannot be scripted or run non-interactively.

```bash
make check-keystore          # confirms the unlocked keystore matches the expected deployer address
make check-activation-sepolia  # confirms the B20 feature is activated on Sepolia
make check-balance-sepolia     # confirms the deployer has gas
make deploy-sepolia            # prompts for the keystore password, broadcasts, verifies on BaseScan
```

`deploy-sepolia` prints three values once it finishes — save them:

- `HabitTracker deployed at: 0x...`
- `STREAK_TOKEN at: 0x...`
- the block number the deploy transaction landed in (check the BaseScan link it verifies, or `cast receipt <txhash> blockNumber`)

## 3. Frontend

```bash
cd web
cp .env.example .env.local
```

Edit `.env.local` and set `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` — get a free project ID at [cloud.walletconnect.com](https://cloud.walletconnect.com). Without it, injected wallets (MetaMask, Rabby, etc.) still work; only the WalletConnect option won't.

Point the app at the deployment by editing `web/lib/contracts.ts` — this is the only file that needs to change:

```typescript
84532: { // Base Sepolia
  tracker: '0x...',      // HabitTracker address from step 2
  streakToken: '0x...',  // STREAK_TOKEN address from step 2
  deployedAt: 12345678,  // block number from step 2 — bounds event-log pagination
},
```

Install and run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Connect a wallet with Base Sepolia ETH (faucet: the Coinbase Developer Platform faucet) to check in.

## 4. Verify it's working

- `make test` and `make test-fork` both pass (11/11).
- `npm run build` succeeds in `web/` with no type or lint errors.
- Landing page shows a "Connect Wallet" button; after connecting, the streak badge, check-in button, and 90-day heatmap render.
- `/0x...` (any address, including your own) shows the read-only public view with no check-in button.

## Troubleshooting

- **`base-cast wallet address --account speedrun` hangs or errors with "No such device or address"**: the password prompt needs a real TTY. Run it from an interactive terminal, not through a script or a non-interactive shell.
- **Heatmap stuck on "Loading history…"**: expected against a placeholder/zero contract address, or a deployment with a very old `deployedAt` on a busy public RPC — pagination is chunked and adaptive, so it can take a while. Once `deployedAt` is set to the real deployment block, this should resolve quickly.
- **`make deploy-sepolia` fails at `check-activation-sepolia`**: the B20 feature isn't activated on that network yet. Check `make check-activation-mainnet` isn't what you meant to run, and confirm you're targeting Sepolia.
