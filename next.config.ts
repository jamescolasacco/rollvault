import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
    ] }];
  },
  images: {
    // Only immutable display assets belong in the long-lived image cache.
    // Downloads must always pass through the live roll permission check.
    localPatterns: [{ pathname: "/uploads/**" }, { pathname: "/demo/**" }],
    // Uploads are served from the local disk via app/uploads/[filename], so
    // the default loader handles them. These sizes are tuned to the three
    // derivatives written at upload time plus the strip/lightbox breakpoints.
    deviceSizes: [640, 828, 1080, 1200, 1920, 2400],
    imageSizes: [64, 96, 128, 256, 320, 384],
    formats: ["image/webp"],
    minimumCacheTTL: 31536000,
  },
};

export default nextConfig;
