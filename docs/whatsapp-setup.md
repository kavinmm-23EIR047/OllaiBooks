# WhatsApp setup

Bills and reminders go out through [OpenWA](https://github.com/rmyndharis/OpenWA) (MIT licence, Baileys engine), a separate service with its own storage. OlaiBooks adds no database tables for it.

```
POS (web) → OlaiBooks API → OpenWA → WhatsApp
```

Each workspace gets its own OpenWA session, `tenant-<workspace id>`, chosen by the API from the signed-in workspace. Linking a different number starts a new session (`--2`, `--3`…), because OpenWA counts messages and warms up per session. The old session keeps its STOP replies, which still apply. The browser never sees the OpenWA address or key.

> **Ban risk.** OpenWA is not an official WhatsApp service, and Baileys is the easier of its two engines for WhatsApp to detect. Use a separate number for billing, never a shop's main number, and message only customers who agreed.

## Settings in `apps/api/.env`

| Name | Value |
|---|---|
| `OPENWA_URL` | Address of OpenWA, e.g. `http://127.0.0.1:2785`. Blank hides WhatsApp. |
| `OPENWA_API_KEY` | An **operator** key made in OpenWA, not the admin key |
| `WHATSAPP_TENANT_IDS` | Workspace ids allowed to use it, separated by commas. `*` = everyone, blank = nobody |

## Run it on this PC

OpenWA 0.41.5 is installed in `D:\openwa-gateway`, with its settings in `D:\openwa-gateway\.env`. Started without Docker, OpenWA listens on every network address, so always start it with `local-only.js` as below: that file keeps it on this PC only.

```powershell
cd D:\openwa-gateway; node -r ./local-only.js dist/main.js     # window 1
npm run dev                                                      # window 2, in this project
```

Open the POS, choose **WhatsApp** in the menu, then **Connect WhatsApp**, and scan the code from WhatsApp → Settings → Linked devices.

To install it again elsewhere on Windows (Node 22.19 or newer; copy `.env` and `local-only.js` across too):

```powershell
git clone --depth 1 --branch v0.41.5 https://github.com/rmyndharis/OpenWA.git D:\openwa-gateway
cd D:\openwa-gateway
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'; $env:OPENWA_SKIP_DASHBOARD_POSTINSTALL = '1'
npm ci --ignore-scripts      # the plain install tries to compile SQLite and needs Visual Studio
node scripts/postinstall.js
npm run build
```

## Safety limits (in OpenWA's `.env`)

- A new number may send 20 messages on day 1, rising to 1,000 a day by day 7.
- It may start 5 new chats on day 1, rising to 100 a day by day 7. A first bill to a customer counts as a new chat.
- Set `SEND_QUIET_HOURS=21-8` for live shops, so nothing is sent from 9 pm to 8 am India time. It is off on this PC for testing.
- A customer who replies `STOP` gets no more messages until they reply `START`.

## Going live

1. Rent a small server that is always on and has a permanent disk. Render's free plan has neither.
2. Run OpenWA there behind HTTPS, and allow only the OlaiBooks API to reach it.
3. Set `API_KEY_PEPPER` before its first start, and back up its `data` folder. That folder holds the WhatsApp logins, so keep it private.
4. Create an operator key, then set the three values above in the API's hosting settings. Start with one pilot workspace id, not `*`.

OpenWA stores the linked number's chats for 90 days, private ones included. OlaiBooks reads only STOP/START replies and delivery ticks. This is one more reason to use a separate number.
