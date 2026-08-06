import type { NextConfig } from "next";

/**
 * View Transitions are experimental in Next 16. They're isolated to this one
 * flag deliberately: if they misbehave on the deployed instance, flipping
 * this to `false` reverts route transitions to instant navigation without
 * touching any component. In-page motion is Framer Motion's and is unaffected.
 */
const ENABLE_VIEW_TRANSITIONS = true;

const nextConfig: NextConfig = {
  experimental: {
    viewTransition: ENABLE_VIEW_TRANSITIONS,
  },
  images: {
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
