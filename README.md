# YouTube Wrapped

Your year on YouTube, played back like a rental tape. Drop your Google Takeout export and get a short story of your watching, plus share cards, made entirely in your browser.

**[Open YouTube Wrapped](https://mehdihadizadeh.github.io/youtube-wrapped/)** · [Try the demo tape](https://mehdihadizadeh.github.io/youtube-wrapped/?demo)

> Unofficial. Not affiliated with, endorsed by or sponsored by YouTube or Google.

## What you get

- **A story in four acts.** How much you watched and the days you showed up, your hour of the night, your longest sitting, the Shorts scroll, the ads you sat through, the creators on your shelf, the video you kept coming back to, and the genre that sums you up.
- **Six share cards.** Top creators, tape shelf, tape case, rental receipt, VCR screen (1080 × 1920, for Stories) and a wide cassette label (1200 × 630, for posts). Five colours, and a choice of which number leads: plays, days, streak, night share or Shorts.
- **Save any slide.** Every slide in the story can be saved or shared as an image, with the site's address on it.
- **Every year on the tape.** Pick a single year or all time; switch between them from the card page.

No export yet? The demo tape is a made-up viewer watching real, public videos, so you can see the whole thing first. Link straight to it with `?demo`.

## Privacy

Your watch history never leaves your device.

- The export is read and analysed inside the page, in a Web Worker. There is no server that receives it, no account, no analytics, no cookies and no ads.
- The production page ships with a Content Security Policy of `connect-src 'none'`: it cannot send data anywhere. Open your browser's developer tools and check the Network tab.
- Nothing is stored. Close the tab and it is gone.
- **Pictures are opt-in.** With "Pictures" on, video thumbnails load from YouTube's image server (`i.ytimg.com`) and creator pictures load through a small relay (see [`relay/`](relay/)). The relay only receives public channel IDs, keeps no logs and never sees your history.
- Search history is optional, off unless you turn it on, and never appears on a card.
- Cards and saved slides are drawn on your device. Nothing is posted for you.

## Get your export

1. Open [Google Takeout for YouTube](https://takeout.google.com/settings/takeout/custom/youtube), signed in with the account you watch on.
2. Under "All YouTube data included", keep **history** (and **subscriptions** if you like). Leave out videos so the archive stays small.
3. Create the export as a `.zip`. Google emails you a link, usually within minutes, sometimes hours.
4. Drop the downloaded file(s) on the page. No need to unzip.

### Accepted files

| File | Notes |
| --- | --- |
| Takeout `.zip` | One or several parts; drop split archives together. Files are found by their content, so non-English exports work. |
| Takeout `.tgz` | Read as a stream. |
| `watch-history.html` | Takeout's default format. English and Persian (Jalali) dates are supported. |
| `watch-history.json` | Choose JSON under "Multiple formats" in Takeout. |
| `search-history.html` / `.json` | Optional search slide. |

A full export of about 27,000 entries (28 MB of HTML) is read and analysed in about two seconds; a 110 MB history takes about six.

## How the numbers are made

Every number is a count from your own file. Takeout lists what you opened and when; it has no watch time, no video length and no categories, so the app never estimates minutes watched or topics.

| Insight | How it's worked out |
| --- | --- |
| Plays and days | Watch entries, counted per calendar year in your own time zone. For streaks and the day grid, a viewing day runs 05:00 to 04:59, so a 1 AM video belongs to the evening before. |
| Your hour | The busiest weekday and hour. |
| Longest sitting | The longest stretch of time watching regular videos with under 30 minutes between plays. Ranked by time, not by number of plays, because quick bursts are usually Shorts. Shorts don't count. |
| Shorts | Takeout doesn't mark Shorts, so this is an estimate (see below). |
| Ads | Entries Takeout marks "From Google Ads". |
| Top creators, rewatches, new creators | Counted on regular videos only, so a Shorts feed doesn't pick your favourites. |
| Genre | Nine habits, each scored from typical to extreme. The strongest names you; two within a whisker make a pair. "How we decided" on the slide shows the rule. |

### Spotting Shorts

1. **Certain:** a `/shorts/` link or `#shorts` in the title.
2. **Feed runs:** chains of plays at most three minutes apart that are long and fast (four or more with a median gap up to 100 seconds, or three with a median up to 45).
3. **Channel habit:** fast runs count when at least a fifth of that channel's plays are in such runs; lone plays count from channels that are almost all Shorts.
4. **Neighbours:** a play of at most three minutes right next to a Short is a Short too.
5. Nothing before Shorts launched (14 September 2020) counts.

Checked against about 5,400 plays whose type YouTube itself reported for each video, these rules found 95% of the real Shorts, and 91% of what they called a Short was one. The yearly Shorts share came out within two points of the real one.

## Development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser and analysis tests (node:test)
npm run build    # production build in dist/, then checks for outside URLs
```

Optional: copy `.env.example` to `.env` to use the picture relay locally. `node scripts/build-demo-catalog.mjs` refreshes the demo's list of public videos.

### Project structure

```
src/
  lib/core/      Takeout parsing, dates and analysis (plain JS, tested)
  lib/ingest/    Web Worker that reads .zip/.tgz/files and runs the analysis
  lib/story/     The slides, their order and the story player
  lib/share/     Card renderer (Canvas 2D), card page and slide saver
  lib/ui/        Home, loading and tape-picker screens
  lib/demo/      The demo tape and its catalogue of public videos
relay/           Cloudflare Worker that serves creator pictures
scripts/         Build checks and the demo catalogue builder
tests/           node:test suites
```

### Deployment

Every push to `main` is tested, built and published to GitHub Pages by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The relay URL is passed in as `VITE_CHANNEL_RELAY`. The relay deploys separately with Wrangler; see [`relay/README.md`](relay/README.md).

## Contributing

Bug reports and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). If your export fails to load, open an issue with your account language and the file type. **Never attach your export or screenshots of your history.** Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
