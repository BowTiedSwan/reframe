# Reframe

Reframe is a local-first TypeScript PWA for belief auditing and subconscious reprogramming. It includes a belief ledger, Why Game interrogation flow, origin attribution, suggestion compiler, safety gate, rewrite program generator, session player, progress tracking, input audit, and installable offline shell.

## Run locally

```bash
npm install
npm run dev
```

## Verify

```bash
npm run lint
npm run build
```

Core data is stored locally in IndexedDB through Dexie. The PWA service worker caches the application shell and static assets only.
