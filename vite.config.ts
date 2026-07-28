import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import netlify from "@netlify/vite-plugin-tanstack-start";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";

// This project originally shipped with @lovable.dev/vite-tanstack-config, a wrapper that
// is only meant to run inside Lovable's own hosted build/preview pipeline (it defaults the
// Nitro build target to Cloudflare and wires up Lovable-editor-only dev plugins). For a
// standalone clone that needs to run locally and deploy to Netlify, we compose the same
// underlying pieces directly instead:
//   - tsConfigPaths()   -> resolves the "@/*" import alias from tsconfig.json
//   - tanstackStart()   -> TanStack Start's router/SSR/server-function compiler
//   - netlify()         -> official @netlify/vite-plugin-tanstack-start adapter; this both
//                          prepares the production build for Netlify Functions AND emulates
//                          the Netlify platform (env vars, redirects, etc.) during `vite dev`,
//                          so local dev and the deployed site behave the same way.
//   - viteReact()       -> standard React plugin (must come after tanstackStart())
//   - tailwindcss()     -> Tailwind v4's first-party Vite plugin (CSS-based config, see src/styles.css)
//   - mcpPlugin()       -> from @lovable.dev/mcp-js; generates the /mcp, /.mcp/*, and
//                          /.well-known/oauth-protected-resource routes from src/lib/mcp/index.ts
//                          at build time. This is a local codegen plugin, not a hosted service.
export default defineConfig({
  server: {
    port: 3000,
  },
  plugins: [
    tsConfigPaths(),
    tanstackStart({
      server: {
        // Custom server entry that wraps SSR errors in a friendly HTML page instead of a
        // raw stack trace. See src/server.ts.
        entry: "./src/server.ts",
      },
    }),
    netlify(),
    viteReact(),
    tailwindcss(),
    mcpPlugin(),
  ],
});
