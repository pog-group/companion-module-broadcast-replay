# companion-module-broadcast-replay

A [Bitfocus Companion](https://bitfocus.io/companion) module for Broadcast Replay, written in TypeScript from the
[official module template](https://github.com/bitfocus/companion-module-template-ts).

See [HELP.md](./companion/HELP.md) for what it does and how to connect, and `docs/API.md` in the Broadcast Replay
repository (or Settings › API documentation in the app) for the API it uses.

## Develop

```
yarn            # install (Yarn 4, Node 26)
yarn build      # compile to dist/
yarn dev        # compile on change
yarn lint
yarn test        # build + node --test test/ (mock server)
yarn package    # build a .tgz to import into Companion
```

Structure: `src/api.ts` (HTTP commands, WebSocket state, reconnect), `actions.ts` (one table, one action per API
command), `feedbacks.ts`, `variables.ts`, `presets.ts`, `main.ts`.

The module needs the app's API: HTTP `POST /api/v1/command`, WebSocket `/api/v1/ws?token=…`.
