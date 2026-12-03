# Picture relay

A Cloudflare Worker that serves YouTube channel pictures to YouTube Wrapped, so the app can show creators' pictures without a YouTube API key in the browser.

```
GET /v1/avatar/:channelId   ->  image/jpeg
```

- Accepts only well-formed channel IDs (`UC` + 22 characters) and only requests coming from the app's own origins (`ALLOWED_ORIGINS` in `wrangler.toml`).
- Looks the picture up with the YouTube Data API when `YOUTUBE_API_KEY` is set, and falls back to the public `og:image` of the channel page.
- Returns the image with CORS headers (so it can be drawn on share cards) and caches it at the edge for a week.
- Receives nothing but the channel ID. No logging, no storage beyond Cloudflare's cache.

## Deploy

```bash
cd relay
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put YOUTUBE_API_KEY   # optional, recommended
```

Restrict the API key in the Google Cloud console to the YouTube Data API v3. Then set the Worker URL as `VITE_CHANNEL_RELAY` for the app build.
