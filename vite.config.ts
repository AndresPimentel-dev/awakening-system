// Shared TanStack Start and Vite configuration from the active Lovable build integration.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    // Emit the static index.html shell so the publisher always has an HTML entry point.
    spa: { enabled: true },
  },
  // Pin the publish layout (dist/client + dist/server) for every build, not just
  // inside Bolt's sandbox: a plain `vite build` otherwise emits to .output and
  // the publisher reports "Could not find a build output directory to publish."
  nitro: {
    preset: "cloudflare-module",
    output: {
      dir: "dist",
      serverDir: "dist/server",
      publicDir: "dist/client",
    },
  },
});
