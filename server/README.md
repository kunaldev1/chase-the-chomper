# Escape Hunt server

Play locally, from the project folder, in two terminals:

1. `npm run server` starts the room server on port 8787.
2. `npm run dev` starts the game. Choose "Escape Hunt" and open three tabs.

For phones on a trusted private Wi-Fi, use `npm run dev -- --host`.

Deploy: `npx wrangler login`, then `npx wrangler deploy --config server/wrangler.toml`.
The published game shows Escape Hunt only when it is built with `VITE_ESCAPE_SERVER` set to the
deployed address.

Connect a WebSocket to `/room/ABC123` (six capital letters or digits).

Messages sent by a client:

- `{"type":"join","name":"Asha"}` returns a private reconnect `token`
- `{"type":"rejoin","token":"..."}`
- `{"type":"start"}` (host only, 3 to 6 players)
- `{"type":"input","x":0,"z":-1,"sprint":false,"interact":false}` (send when it changes)
- `{"type":"ability","ability":"attack"}` (or `burst`, `roar`; monster only)

The server replies with `{"type":"state","state":{...}}` or `{"type":"error","reason":"..."}`.
The game screen lives in `src/escape/client`, and its 3D scene in `src/escape/client/world`.
