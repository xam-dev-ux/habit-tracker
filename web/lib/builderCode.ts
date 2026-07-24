import { Attribution } from "ox/erc8021";
import type { Hex } from "viem";

// ERC-8021 transaction attribution (Base Builder Codes): appends a small suffix to calldata so
// base.dev can attribute this app's onchain transactions. Registered per-app at base.dev →
// Settings → Builder Code. Undefined when unset, so calls proceed unmodified without one.
const BUILDER_CODE = process.env.NEXT_PUBLIC_BUILDER_CODE;

export const BUILDER_CODE_DATA_SUFFIX: Hex | undefined = BUILDER_CODE
  ? Attribution.toDataSuffix({ codes: [BUILDER_CODE] })
  : undefined;
