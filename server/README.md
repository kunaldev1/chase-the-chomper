# Escape Hunt server

Run locally from this folder: `npx wrangler dev`
Deploy: `npx wrangler login`, then `npx wrangler deploy`

Connect a WebSocket to `/room/ABC123` (six capital letters or digits).

Messages sent by a client:

- `{"type":"join","name":"Asha"}` returns a private reconnect `token`
- `{"type":"rejoin","token":"..."}`
- `{"type":"start"}` (host only, 3 to 6 players)
- `{"type":"input","x":0,"z":-1,"sprint":false,"interact":false}` (send when it changes)
- `{"type":"ability","ability":"attack"}` (or `burst`, `roar`; monster only)

The server replies with `{"type":"state","state":{...}}` or `{"type":"error","reason":"..."}`.
There is no game screen for this yet.
