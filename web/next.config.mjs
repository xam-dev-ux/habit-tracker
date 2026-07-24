/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { webpack }) => {
    // wagmi's connector bundle transitively imports @coinbase/cdp-sdk's x402 (onchain payments)
    // code path, which depends on optional @x402/* packages that aren't installed. This project
    // never uses Coinbase Smart Wallet or payment features (injected wallets + WalletConnect
    // only), so that code path is dead weight — stub it out instead of installing unused
    // payment-protocol dependencies just to satisfy webpack's static resolution.
    config.plugins.push(new webpack.IgnorePlugin({ resourceRegExp: /^@x402\// }));
    return config;
  },
};

export default nextConfig;
