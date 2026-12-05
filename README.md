# YouTube Wrapped

Your year on YouTube as a short story you can share, made from your Google Takeout export, entirely in your browser.

**[Open YouTube Wrapped](https://mehdihadizadeh.github.io/youtube-wrapped/)**

No export yet? Press **Play the demo tape** to see the whole story: a made-up viewer watching real, public videos. Link straight to it with `?demo`.

Drop the `.zip` Google gives you and play your year back like a rental tape: how much you watched, the days you showed up, your hour of the night, your longest sitting, the Shorts scroll, the ads you sat through, the creators on your shelf, and the genre that sums you up. Then make a share card in one of four styles (tape case, rental receipt, VCR screen, or a wide cassette label for posts and links) and five colours, and choose exactly what it shows.

> Unofficial. Not affiliated with, endorsed by or sponsored by YouTube or Google.

## Privacy

Your watch history never leaves your device.

- The export is read and analysed inside the page, in a Web Worker. There is no server that receives it, no account, no analytics, no cookies and no ads.
- The production page ships with a Content Security Policy of `connect-src 'none'`: it is technically unable to send data anywhere. Open your browser's developer tools and check the Network tab.
- Nothing is saved. Close the tab and it is gone.
- **Pictures are opt-in.** If you turn on "Show pictures", video thumbnails load from YouTube's image server (`i.ytimg.com`) and creator pictures load through a small image relay (see [`relay/`](relay/)). The relay only receives public channel IDs, one image request at a time; it never sees your history, and it keeps no logs.
- Search history is optional, off by default, and never appears on share cards.
- Share cards are drawn locally. You review and edit what they show before saving; nothing is posted for you.

## Get your export

1. Open [Google Takeout for YouTube](https://takeout.google.com/settings/takeout/custom/youtube), signed in with the account you watch on.
2. In "All YouTube data included", keep **history** (and **subscriptions** if you like). Leave out videos so the archive stays small.
3. Create the export as a `.zip`. Google emails you a link, usually within minutes.
4. Drop the downloaded file(s) on the page. No need to unzip.

### Accepted files

| File | Notes |
| --- | --- |
| Takeout `.zip` | One or several parts; drop split archives together. Files are found by their content, so non-English exports work. |
| Takeout `.tgz` | Read as a stream. |
| `watch-history.html` | Takeout's default format. English and Persian (Jalali) dates are supported. |
| `watch-history.json` | Choose JSON under "Multiple formats" in Takeout. |
| `search-history.html` / `.json` | Optional search act. |

## What's in the story

Every number is a count from your own file. Where a rule is involved, the story says so.

| Insight | How it's worked out |
| --- | --- |
| Plays and days | Count of watch entries; a viewing day runs 05:00 to 04:59, so a 1 AM video counts toward the evening before. |
| Day-by-day calendar, longest streak, busiest day | Plays per viewing day. |
| Your hour | The busiest weekday and hour in your own time zone. |
| Longest sitting | Regular videos with under 30 minutes between plays. Shorts don't count. |
| Shorts | An estimate: a `/shorts/` link, `#shorts` in the title, or three or more plays under 75 seconds apart. Takeout doesn't mark Shorts. |
| Ads | Entries Takeout marks "From Google Ads". |
| Top creators, rewatches, new creators | Counted on regular videos only, so a Shorts feed doesn't pick your favourites. |
| Genre | Six published rules (for example "1 in 5 plays after midnight"); the slide shows the rule that matched. |

### What the export can't tell us

Takeout lists what you opened and when. It has no watch time, no video length, no categories and no channel pictures, so this app never estimates minutes watched or topics. Gaps can come from paused history or auto-delete (3, 18 or 36 months).

## Development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser and analysis tests (node:test)
npm run build    # production build in dist/, then checks for external URLs
```

Optional: copy `.env.example` to `.env` to use the picture relay locally.

### Project structure

```
src/
  lib/core/      Takeout parsing, date handling, analysis (plain JS, tested)
  lib/ingest/    Web Worker that reads .zip/.tgz/files and runs the analysis
  lib/story/     The slides and their order
  lib/share/     Share card renderer (Canvas 2D) and review screen
  lib/ui/        Upload, loading and tape-picker screens
relay/           Cloudflare Worker that serves creator pictures
tests/           node:test suites
```

### Deployment

Every push to `main` is tested, built and published to GitHub Pages by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The relay URL is passed in as `VITE_CHANNEL_RELAY`.

The relay deploys separately with Wrangler; see [`relay/README.md`](relay/README.md).

## Contributing

Bug reports and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). If your export fails to load, please open an issue describing your account language and the file type. **Never attach your export or screenshots of your history.**

## License

[MIT](LICENSE)
