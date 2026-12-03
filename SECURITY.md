# Security policy

## Reporting a vulnerability

Please report security or privacy issues privately through [GitHub's private vulnerability reporting](https://github.com/MehdiHadizadeh/youtube-wrapped/security/advisories/new) rather than a public issue. You'll get a reply within a week.

Especially relevant:

- any way the page could send export data off the device,
- a way to make the picture relay (`relay/`) fetch arbitrary URLs or leak its API key,
- script injection through titles, channel names or search terms in an export.

## Design notes

- The production page sets `connect-src 'none'` in its Content Security Policy; the only outside images allowed are `i.ytimg.com` and the relay, and both are opt-in.
- Export text is rendered as text, never as HTML.
- The relay accepts only channel IDs matching `^UC[A-Za-z0-9_-]{22}$`, only from the app's origins, and only fetches from YouTube hosts.
