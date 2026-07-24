# Publish

Manual steps to ship the frontend to Vercel and, when ready, the contracts to Base mainnet.
Both involve credentials this assistant cannot use non-interactively (Vercel login, the
`speedrun` keystore password) — every command below is meant to be run by you, in your own
terminal.

## Current status (as of the Sepolia deployment)

- `HabitTracker`: [`0x85e1C4c91E52b61f8536fc4cDd0BF9948d738C21`](https://sepolia.basescan.org/address/0x85e1C4c91E52b61f8536fc4cDd0BF9948d738C21) on Base Sepolia, verified on Sourcify (`exact_match`).
- `STREAK_TOKEN`: `0xb2000000000000000000007A4838593644c49832`.
- Mainnet B20 activation (`ActivationRegistry.isActivated(keccak256("base.b20_asset"))`): **already returns `true`** — the Azul-upgrade gate that blocked mainnet is lifted. Deploying to mainnet is now a decision, not a technical blocker.
- Mainnet deployer balance: ~0.031 ETH — likely enough (Sepolia deploy cost ~0.000004 ETH; Base gas is cheap), but re-check with `make check-balance-mainnet` before deploying, since gas price varies.

## 1. Frontend — Vercel

Run from `web/`:

```bash
cd web
npx vercel login          # interactive — opens a browser, confirms your Vercel account
npx vercel link           # links this directory to a Vercel project (creates one if needed)
```

Set the environment variables in the Vercel dashboard (or via `vercel env add`) for the
**Production** environment — same names as `web/.env.local`:

- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`
- `NEXT_PUBLIC_BUILDER_CODE`

Neither is a secret in the private-key sense (both are meant to be visible client-side — the
Builder Code is literally embedded in public transaction calldata), but they're still
per-account values, not something to hardcode into the repo.

Deploy:

```bash
npx vercel --prod
```

Confirm the deployed site works: connect a wallet, confirm the streak badge and heatmap load
against Base Sepolia, and that `/{your address}` renders the public view.

## 2. Contracts — Base mainnet

Only do this when you've decided to ship for real — it costs real ETH and is irreversible.

```bash
cd contracts
make check-keystore           # confirms the speedrun keystore unlocks to the expected address
make check-activation-mainnet # confirms the B20 feature is active (already true as of writing)
make check-balance-mainnet    # confirms there's enough gas
make deploy-mainnet           # prompts for the keystore password, broadcasts, verifies
```

`deploy-mainnet` has a 5-second abort window (`Ctrl-C`) before it broadcasts, and chains
`check-keystore` + `check-activation-mainnet` automatically so it refuses to run against the
wrong wallet or before activation. It prints the same three lines the Sepolia deploy did:

```
HabitTracker deployed at: 0x...
STREAK_TOKEN at: 0x...
Deployer (keystore): 0x8F058fE6b568D97f85d517Ac441b52B95722fDDe
```

Save those. Verification defaults to Sourcify (no `BASESCAN_API_KEY` needed — Base's explorer
cross-references Sourcify data). If you want direct BaseScan/Etherscan verification instead, set
`BASESCAN_API_KEY` in `contracts/.env` and rerun with `--etherscan-api-key $BASESCAN_API_KEY`.

### After mainnet deploy

1. Update `web/lib/contracts.ts` — the `8453` (mainnet) entry: `tracker`, `streakToken`, and
   `deployedAt` (the block number from the deploy, same as was done for the `84532` entry).
2. Redeploy the frontend (`npx vercel --prod`) so it picks up the new addresses.
3. In the RainbowKit wallet picker, mainnet becomes usable automatically — `isDeployed(8453)`
   in `lib/contracts.ts` flips to `true` once the address is no longer the zero placeholder.

## 3. Basename (optional, cosmetic)

Register a Basename at [base.org/names](https://base.org/names) for
`0x8F058fE6b568D97f85d517Ac441b52B95722fDDe` if you want the deployer address to show a
human-readable name on BaseScan and in wallets.

## 4. Announce

- Draft a Farcaster cast in `/base-builds` linking the live Vercel URL.
- Consider a PR to [awesome-base](https://github.com/base/awesome-base) once the app has been
  live and working for a bit.

## Checklist

- [ ] Frontend live on Vercel, env vars set for production.
- [ ] Wallet connect, check-in, and the public `/{address}` view all confirmed working against
      the live Vercel deployment (not just local dev).
- [ ] Mainnet deploy decision made deliberately — not a default step.
- [ ] If deployed to mainnet: `web/lib/contracts.ts` updated, frontend redeployed, contract
      verified.
- [ ] Basename registered (optional).
- [ ] Farcaster cast / awesome-base PR (optional).
