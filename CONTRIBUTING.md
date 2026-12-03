# Contributing

Thanks for helping. A few ground rules keep this project private by design.

## Privacy rules

- **Never commit real exports**, files derived from them, or screenshots of real history. `.gitignore` blocks the usual names (`*.zip`, `watch-history.*`, `samples/`); keep your test data in `samples/`.
- Don't add analytics, trackers, third-party scripts, fonts or images. `npm run build` fails if the bundle references an outside origin that isn't on the allow list in `scripts/check-no-external.mjs`.
- Anything that sends data off the device must be opt-in, explained in the UI, and limited to public identifiers.

## Workflow

1. Fork, then branch from `main` (`feat/…`, `fix/…`, `docs/…`).
2. `npm install`, `npm test`, `npm run build` must pass.
3. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `ci:`).
4. Open a pull request describing what changed and how you checked it. UI changes: include a before/after screenshot made with **synthetic** data.

## Reporting export problems

Open an issue with your account language, the file type (`.zip`, `.html`, `.json`) and the error message. If you can, paste one anonymised entry (replace titles and channel names). Do not upload the file.

## Code style

- Parsing and analysis live in `src/lib/core/` as plain, side-effect-free functions with tests in `tests/`.
- UI is Svelte 5 with scoped styles; colours and type come from the tokens in `src/app.css`.
- Respect `prefers-reduced-motion` for any new animation.
