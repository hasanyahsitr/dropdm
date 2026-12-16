# OpenDM

[**Türkçe rehber**](README.tr.md) · [Guided setup with ChatGPT or Claude](SETUP_WITH_AI.md) · [MIT](LICENSE)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hasanyahsitr/opendm)

Turn Instagram comments into private replies. A self-hosted ManyChat alternative for one professional Instagram account per deployment. Choose Turkish or English in the dashboard. Send a single message or wait for a Quick Reply before sending the link.

**Hosting can cost 0 TL** within the [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) and [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) quotas. Use the included workers.dev domain. Exceeding free limits can interrupt delivery. No VPS, PostgreSQL, Redis or AI subscription is required. Optional AI clients or APIs may cost extra.

## Dashboard

The panel starts in your device's light or dark theme. Use the sun or moon in the header to change it. Theme, language and desktop sidebar preferences stay in the current browser. Overview shows successful DMs for the last 7, 14 or 30 calendar days in UTC, including today. The last 24 hours card uses a rolling window. Message history shows local times.

Search automations by name, keyword or media ID. The editor previews the opening DM and optional follow-up with a sample username. Previewing a message does not send it.

## What's new in v0.2

- **Automations** supports post and Reel comments, live comments, DM keywords and fallback, story replies and mentions, conversation starters, referral links and ads. Each user gets one opening per rule. DM keyword matches take precedence over fallback.
- Pick from the latest ten posts, enter a media ID or bind to the next post. The next-post check looks for the first new item among the latest ten on comments and every five minutes. Match any text or exclude comma-separated terms.
- Add a second opening for a randomized 50/50 A/B test. Add up to five lines for a public reply. One line is picked at random only after Meta accepts the opening DM.
- Branch on up to two Quick Replies. Optional follow checks allow one invitation and one retry. An unknown status stops delivery. Specify why you collect email so recipients can consent or type SKIP. Delays and one non-click reminder require interaction and expire after 24 hours. A five-minute cron drains up to three jobs per run, so busy queues can delay delivery.
- Optional tracking redirects the first HTTPS link of the final message. CTR counts unique visited links over tracked deliveries. Known preview bots are filtered, but visits do not prove human engagement. Cards separate opening DMs, Quick Replies, clicks and public replies. Global totals count opening and second DMs.
- **Inbox** keeps the latest 50 incoming texts and OpenDM messages per person starting at upgrade. Content, email, tags and custom fields are stored in D1. Save a per-contact pause for human takeover. Manual replies require an open 24-hour window. STOP and DURDUR override delivery. Optional [Google Sheets export](docs/Sheets.md) requires confirmation.
- **Meta tools** requires the corresponding [webhook fields](https://developers.facebook.com/documentation/instagram-platform/webhooks/fields) in your Meta app. Enable `live_comments`, `messaging_postbacks` and `messaging_referral` before subscribing. Publishing one to four active starters replaces existing questions. Ad triggers depend on an incoming `ad_id`. Availability varies by login type and permissions.

## Five-minute setup

Allow about five minutes with your accounts and permissions ready. Meta onboarding, review and deployment times vary. You need GitHub, Cloudflare, Meta for Developers and an Instagram Business or Creator account.

1. **Deploy.** Use the button above, connect GitHub, keep the D1 binding named `DB` and set the only Worker secret, `ADMIN_PASSWORD`, to a unique random password of at least 16 characters. Save it in a password manager. [Cloudflare provisions D1](https://developers.cloudflare.com/workers/platform/deploy-buttons/) and replaces the placeholder ID. Open your HTTPS Worker URL and log in. The first request initializes the tables. Choose **EN** in the header.
2. **Create the Meta app.** Follow step 1 of `/setup` to [Meta for Developers](https://developers.facebook.com/apps/). Select Instagram content and messaging with **Instagram API with Instagram Login**. Add your professional account, accept any tester invite and generate an Instagram user access token. Enable `instagram_business_basic`, `instagram_business_manage_comments` and `instagram_business_manage_messages`. Check app mode, account roles and access level before testing with the public.
3. **Save credentials.** Enter the Instagram Access Token, the webhook signing App Secret and numeric Instagram Account ID from the app's Instagram setup. Enter the numeric Instagram profile ID returned as `id` for your token. Update all three in step 2 when the token expires.
4. **Verify the webhook.** Copy the URL and Verify Token from step 3 into Meta's Instagram webhook settings. Verify and save, then enable `comments` and `messages`.
5. **Test.** Step 4 checks the profile and the last successful callback challenge at this URL, then requests both subscriptions via `/{account}/subscribed_apps`. Check Conversation Routing if migrating from ManyChat. A green card cannot verify the signing secret or guarantee delivery. Create an active rule with keyword `catalog` and opening `Hi {username}!`. Comment from another eligible account and refresh the logs. Check both the inbox and message requests. For a two-step test, use a fresh rule and comment, then tap the button in Instagram.

## Troubleshooting missing DMs

Comment from another account and select **Message history → Refresh**. Expand a row to inspect the last 20 `POST /webhook` requests. Each receipt shows the request size, signature check, HTTP status and up to 20 event summaries. Raw bodies and signatures are excluded.

- No new row? Check the callback URL, `comments` field and account subscription in [Unified Login setup](https://developers.facebook.com/documentation/instagram-platform/webhooks/setup).
- HTTP 403 with a signature error? Check **App settings → Basic → App Secret** in the sending app. Select **Update App Secret only** in step 2 to keep your current access token. The Verify Token is only used for the GET challenge.
- HTTP 200 acknowledges receipt. [Comment IDs](https://developers.facebook.com/documentation/instagram-platform/webhooks/examples) can arrive as `value.id` or `value.comment_id`. Check the matching result, the separate Meta HTTP status and any delivery error in message history.

## How it works

- `src/index.ts` serves the Hono API and the single-page dashboard in `src/ui/`. Alpine.js and Tailwind load from a pinned CDN with integrity checks. The browser needs network access. Admin cookies are signed, HttpOnly, SameSite=Strict and expire after 12 hours.
- `src/storage.ts` initializes [schema.sql](schema.sql). D1 stores the three Meta fields as an AES-GCM ciphertext with a random IV and an HKDF key derived from the admin secret and a random installation salt. Changing the password requires re-entering all three fields. Rotate MCP access separately. The verify token, rules, usernames, IDs, delivery history and opt-outs are stored in D1. Restrict database access and decide how long to retain this data.
- `src/meta.ts` verifies HMAC-SHA256 over the raw webhook body. It processes signed events with `waitUntil` and uses the [Instagram API](https://developers.facebook.com/docs/instagram-platform/) with Graph API v22.0. After trimming surrounding whitespace, OpenDM routes `IGA` tokens to `graph.instagram.com` and checks `/me?fields=id,username,account_type`. All other tokens, including `EAA`, use `graph.facebook.com` and `/{account}?fields=id,username`. Both routes use `/{account}/messages` for private replies and follow-ups. Turkish-aware substring matching gives media-specific rules priority, then the oldest matching active rule wins.
- D1 reserves each step before sending. A comment and a user/rule pair can each trigger it once. Quick Replies are bound to the sender. Pausing or deleting a rule blocks pending follow-ups. A standalone `STOP` or `DURDUR` DM permanently suppresses future automation for that sender. Deleting a rule preserves delivery history.
- This MVP has no durable delivery queue. Failed or uncertain sends remain in the logs and are not retried automatically. Large batches can hit Worker limits. Review Meta's [messaging rules](https://developers.facebook.com/docs/messenger-platform/send-messages/) and check the two-step format with your live account. If Meta rejects it, use the single-message option.

## Connect AI

Generate a key in **Connect AI (MCP)**. Copy it immediately. Only a SHA-256 hash persists. Rotation or revocation invalidates existing access. Never put configurations containing a key in source control or chat. The client can read logs and create or change automations. Review write requests and treat log content as untrusted.

- **Cursor** uses the copied JSON in `~/.cursor/mcp.json`.
- **Claude Desktop** uses `claude_desktop_config.json` and [mcp-remote](https://github.com/punkpeye/mcp-remote) through Node.js and npx. Merge with existing entries and restart the client.
- **ChatGPT** uses the HTTPS `/mcp` URL, OAuth and dynamic registration (DCR) in an eligible custom plugin workspace. The JSON is for a plugin's `.mcp.json` file. In the web interface paste the URL, then approve access in OpenDM. Only the [stable ChatGPT callback](https://developers.openai.com/plugins/build/auth) is accepted. One ChatGPT grant lasts 24 hours. Reconnect after expiry. The separate Responses API example is a request fragment for developers.

`/mcp` supports stateless Streamable HTTP POST with JSON-RPC 2.0, Bearer credentials, JSON responses, and MCP revisions 2025-03-26, 2025-06-18 and 2025-11-25. The five tools are `list_automations`, `create_automation`, `toggle_automation`, `get_stats` and `list_recent_logs`.

## Local development

Use Node.js 24 and npm. Copy `.dev.vars.example` to `.dev.vars` and set a local password for development. Never commit that file. Tests use temporary credentials.

```sh
npm ci
npm run typecheck
npm run smoke
npm run dev
```

Smoke tests run the Wrangler dry-run bundle in Miniflare with a local D1 database and mocked outbound Graph calls. No real DM is sent. Use the deployment button for a new installation. CLI deployments require the actual D1 database ID and a configured Worker secret.
