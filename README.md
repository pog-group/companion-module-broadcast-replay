# companion-module-broadcast-replay

A [Bitfocus Companion](https://bitfocus.io/companion) module for Broadcast Replay, written in TypeScript from the
[official module template](https://github.com/bitfocus/companion-module-template-ts).

See [HELP.md](./companion/HELP.md) for what it does and how to connect, and `docs/API.md` in the Broadcast Replay
repository (or Settings › API documentation in the app) for the API it uses.

## Develop

```
yarn            # install (Node 26, Yarn 4 through `corepack enable`)
yarn build      # compile to dist/
yarn dev        # compile on change
yarn lint
yarn test       # build + node --test test/ (mock server)
yarn package    # build a .tgz to import into Companion
```

Structure: `src/api.ts` (the WebSocket for state and commands, HTTP without it, reconnect), `actions.ts` (one table: a few
actions with a selector, turned into API commands), `feedbacks.ts`, `variables.ts`, `presets.ts`, `upgrades.ts` (buttons
made with older versions), `main.ts`.

`test/app.json` is the app's API as the app describes it: the tests hold every action, with all its options, against it.
After a change of the API, record it again from a running app with an empty project, then add what the tests ask for:

```
node tools/record-app.mjs 0.13.0 127.0.0.1 7420 <token>
```

The module needs Companion 5.1 or newer (module API 2.2) and the app's API: WebSocket `/api/v1/ws`, HTTP
`GET /api/v1/state` and `POST /api/v1/command`, each with the token in the `Authorization` header.
