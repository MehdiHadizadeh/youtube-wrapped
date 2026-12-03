import { defineConfig, loadEnv, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// The production page cannot talk to any server: connect-src 'none' blocks fetch,
// XHR, WebSocket and beacons. Images are limited to the opt-in pictures: video
// thumbnails from YouTube and channel pictures from our relay. Dev skips the policy
// because Vite's HMR needs a socket.
function policy(relay: string) {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `img-src 'self' data: blob: https://i.ytimg.com ${relay}`.trim(),
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join("; ");
}

const csp = (relay: string): Plugin => ({
  name: "privacy-csp",
  apply: "build",
  transformIndexHtml: (html) =>
    html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy(relay)}" />`),
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const relay = env.VITE_CHANNEL_RELAY ? new URL(env.VITE_CHANNEL_RELAY).origin : "";
  return {
    base: "./",
    plugins: [svelte(), csp(relay)],
    worker: { format: "es" },
    build: { target: "es2022", assetsInlineLimit: 0 },
  };
});
