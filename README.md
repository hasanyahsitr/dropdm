<h1 align="center"><a href="https://dropdm.aeonavis.io/en/"><img src="docs/showcase/en-intro.svg" width="100%" alt="DropDM · From Instagram comments to DMs"></a></h1>

<p align="center"><a href="README.tr.md"><strong>Türkçe</strong></a>　·　<a href="https://dropdm.aeonavis.io/en/#panel">Dashboard tour</a>　·　<a href="https://dropdm.aeonavis.io/en/#setup">Setup guide</a>　·　<a href="docs/MCP.md">MCP</a>　·　<a href="docs/UPGRADE.md">Upgrade</a>　·　<a href="LICENSE">MIT</a></p>

**DropDM** is an open-source ManyChat alternative on your own Cloudflare account. Send an automatic DM when someone comments **GUIDE** on a post, pick up the conversation in your inbox and track link clicks.

<p align="center"><a href="https://deploy.workers.cloudflare.com/?url=https://github.com/hasanyahsitr/dropdm"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare Workers"></a></p>

Each deployment manages one professional Instagram account. **Hosting can cost 0 TL** within the [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) and [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) quotas. Use the included workers.dev domain. Exceeding free limits can interrupt delivery. No VPS, PostgreSQL, Redis or AI subscription is required. Optional AI clients or APIs may cost extra.

## [v0.7.0 · Delivery queue and inbox](https://github.com/hasanyahsitr/dropdm/releases/tag/v0.7.0)

Open **System & maintenance** to see waiting events, work in progress, scheduled messages and recent issues. [See the queue](https://dropdm.aeonavis.io/en/#queue) · [Upgrade safely](docs/UPGRADE.md#english)

![Queue status and troubleshooting](site/public/assets/en-queue-v7.png)

- Signed events are stored in D1 before acknowledgment. Message content is encrypted while queued. Successful jobs leave the queue immediately.
- Up to six regular jobs run concurrently, dropping to two at 80% of the estimated daily free allowance. STOP takes priority. The minute timer picks up pending work within its query budget.
- After 15 minutes waiting or five minutes in progress, unfinished jobs go to review. The queue clears content and recipient identifiers and keeps diagnostics for up to 24 hours from arrival. Check Instagram before responding manually.
- The inbox shows profile photos when Meta permits, with initials as a fallback. The new connection tabs bring setup, integrations, maintenance and MCP together.

## [v0.6.2 · Pre-launch checks](https://github.com/hasanyahsitr/dropdm/releases/tag/v0.6.2)

1. **Setup → 1** covers professional accounts, developer verification, roles, permissions and alternative sign-in options when SMS fails.
2. **Setup → 4** separates profile, webhook and subscription results. Start a DM test, pick an active rule and comment from another account. Check the latest 20 receipts for a fresh signed comment and matching API result. Confirm receipt manually in the second account’s inbox or requests.
3. **System health** explains access issues. Explicit API blocks, invalid tokens and denied profile permissions pause sends. Rule states and opt-outs stay intact. A successful manual or hourly profile check resumes new events. Skipped comments are never replayed. Telegram outage and recovery alerts are optional.

[Upgrade an existing deployment](docs/UPGRADE.md) · [Meta restrictions](https://dropdm.aeonavis.io/en/#meta-access)

## Dashboard tour

Follow a workshop announcement across four screens. All screenshots use sample data. Click any image to enlarge it.

<table>
<tr>
<td width="50%" valign="top"><strong>01　Automations</strong><br>Choose the workshop rule.<br><br><a href="docs/showcase/en-rules.png"><img width="100%" src="docs/showcase/en-rules.png" alt="Automations"></a></td>
<td width="50%" valign="top"><strong>02　Visual editor</strong><br>Preview the first DM and quick reply.<br><br><a href="docs/showcase/en-editor-v5.png"><img width="100%" src="docs/showcase/en-editor-v5.png" alt="Visual editor"></a></td>
</tr>
<tr>
<td width="50%" valign="top"><strong>03　Inbox</strong><br>Answer a follow-up question.<br><br><a href="docs/showcase/en-inbox.png"><img width="100%" src="docs/showcase/en-inbox.png" alt="Inbox"></a></td>
<td width="50%" valign="top"><strong>04　Conversions</strong><br>Track replies and link clicks.<br><br><a href="docs/showcase/en-overview-v5.png"><img width="100%" src="docs/showcase/en-overview-v5.png" alt="Conversions"></a></td>
</tr>
</table>

## From a comment to a booking

You announce a workshop on Instagram. Someone comments **GUIDE** on your Reel.

| Step | What your follower sees | What you set up |
| --- | --- | --- |
| 1. First DM | “Hi {username} 👋 Would you like the workshop guide?” | Pick the Reel and enter GUIDE and your opening message. |
| 2. Link | They tap “Send the guide” and receive the schedule. | Enable a Quick Reply and put the link in the follow-up. |
| 3. Questions | “Can I join a weekend session?” | Reply from the inbox. Pause automation for this person if needed. |
| 4. Follow-up | They can opt in to share their email. | Enable email collection. Get a Telegram alert or use n8n to update your CRM. |

## Three ways to install

| Option | How to start |
| --- | --- |
| **Do it yourself** | [Follow the Cloudflare and Meta steps](#five-minute-setup). Allow about five minutes with accounts and permissions ready. |
| **Use an AI agent** | [Copy the English prompt](https://dropdm.aeonavis.io/en/#agent) or [open the Claude Computer Use / ChatGPT Agent guide](SETUP_WITH_AI.md). |
| **Done-for-you setup** | [Request support](mailto:hasan@hasanyahsi.com?subject=DropDM%20Kurulum%20Destegi). Allow about 30 minutes with accounts and permissions ready. |

> **Handle sign-in and secrets yourself.** Keep passwords, verification codes, App Secret and access tokens out of chats and GitHub. If Meta imposes a cooldown, resume after the wait.

## Five-minute setup

Allow about five minutes with your accounts and permissions ready. Meta onboarding, review and deployment times vary. You need GitHub, Cloudflare, Meta for Developers and an Instagram Business or Creator account.

1. **Deploy.** Use the button above, connect GitHub, keep the D1 binding named `DB` and set the only Worker secret, `ADMIN_PASSWORD`, to a unique random password of at least 16 characters. Save it in a password manager. [Cloudflare provisions D1](https://developers.cloudflare.com/workers/platform/deploy-buttons/) and replaces the placeholder ID. Open your HTTPS Worker URL and log in. The first request initializes the tables. Choose **EN** in the header.
2. **Create the Meta app.** Follow step 1 of `/setup` to [Meta for Developers](https://developers.facebook.com/apps/). Select Instagram content and messaging with **Instagram → API setup with Unified login**. Add your professional account, accept any tester invite and generate a system user access token (EAA…). Enable `instagram_basic`, `instagram_manage_comments` and `instagram_manage_messages`. Check app mode, account roles and access level before testing with the public.
3. **Save credentials.** Enter the Instagram Access Token, the webhook signing App Secret and numeric Instagram Account ID from the app's Instagram setup. Enter the numeric Instagram profile ID returned as `id` for your token. Update all three in step 2 when the token expires.
4. **Verify the webhook.** Copy the URL and Verify Token from step 3 into Meta's Instagram webhook settings. Verify and save, then enable `comments` and `messages`.
5. **Test.** Step 4 checks the profile and the last successful callback challenge at this URL, then requests both subscriptions via `/{account}/subscribed_apps`. Check Conversation Routing if migrating from ManyChat. A green card cannot verify the signing secret or guarantee delivery. Create an active rule with keyword `catalog` and opening `Hi {username}!`. Comment from another eligible account and refresh the logs. Check both the inbox and message requests. For a two-step test, use a fresh rule and comment, then tap the button in Instagram.

## Quick start

1. After setup, select **Automations → TESTDM**, review the target and save. Comment TESTDM from another eligible account. The first test needs no MCP or AI account.
2. Try **Price inquiry** or **Appointments**. Add optional buttons, consent-based email collection, inbox handoff or tracked links.
3. **Integrations** starts disabled. Save each card separately. Tests use saved values. Blank secret fields retain existing credentials.

## Dashboard

The panel starts in light mode and remembers your choice. Use the sun or moon in the header to change it. Theme, language and desktop sidebar preferences stay in the current browser. Overview shows successful DMs for the last 7, 14 or 30 calendar days in UTC, including today. The last 24 hours card uses a rolling window. Message history shows local times.

Search automations by name, keyword or media ID. The editor previews the opening DM and optional follow-up with a sample username. Previewing a message does not send it.

### Inbox

- Visible conversations can load profile pictures from Meta for contacts who have messaged you and have not opted out. Initials are the fallback. Lookups use API quota. Photo URLs stay out of D1 and your browser loads the images directly from Meta.
- **Can reply** filters conversations with an open 24-hour window. The countdown starts at the last incoming DM. STOP and DURDUR block delivery.
- **Edit contact** lets you change tags, custom fields and automation status. Save to apply. Deleting the contact and history requires confirmation.
- Search and filters cover 100 contacts on the current page plus a pinned conversation if present. D1 keeps the last 50 messages per person. While visible, the dashboard checks for changes every 30 seconds. The bell lists up to 20 unread conversations. Selecting a chat marks its messages read.
- Each contact has a separate draft in tab memory. Reloading the page clears drafts. [Google Sheets export](docs/Sheets.md) is optional.

## Reel to rule · v0.6.1 (optional)

Open **Automations → Choose method** to pick a workflow.

### Subscription · MCP

1. Select ChatGPT, Gemini, Claude, Grok Build, Cursor, Antigravity or Codex. Follow the instructions for your app. Your Worker already serves `/mcp`. Never paste your DropDM key or password into a chat.
2. Select an existing Reel, the next post or ask the assistant to confirm the target. Attach the video in your app. If video is unsupported, provide the transcript and on-screen prompt. Your plan limits apply.
3. Select **Copy prompt** and paste it in chat. Check the target, link and message. With MCP write access, approve saving a paused rule and refresh the list. Otherwise use **Create manually** to transfer the draft.

This path does not upload video through DropDM or require an OpenAI API key. [Instructions for all seven apps](https://dropdm.aeonavis.io/en/#reels).

### API key

1. Pick a Reel from the last 10 posts or upload an MP4 up to 20 MiB. Uploads target the next post by default. Check this before publishing.
2. Use a saved OpenAI API key or enter one just for this request. The key needs Files, Responses and GPT-6.3 Astra access. You can leave the DM assistant off. Only submit media you have permission to share. OpenAI API usage costs extra.
3. Confirm and select **Generate draft**. Check the quoted comment prompt, approximate time, keyword and DM. For “Comment GUIDE for the PDF”, supply the actual HTTPS link yourself. Public replies are opt-in. If there is no clear prompt, create the rule manually.
4. **Open in editor**, review the target, then save. The rule starts paused unless you enable it. Test with a new comment from another account.

The Worker sends the selected video with its audio to [OpenAI video understanding](https://developers.openai.com/api/docs/guides/tools-video-understanding). It requests file deletion after analysis and sets a one-hour file expiry with response storage disabled. D1 receives no recording. Generating a draft sends no DM and creates no rule. The model may miss speech or text. The preview indicates which media the API returned.

## New in v0.5.0

- **Overview** includes a four-step tour under the info icon. Select an automation to see conversions over all retained data. Manual replies, follow invitations, email prompts and reminders count towards total DMs from this release forward. Earlier totals are unchanged.
- **Automations** includes six industry templates. Duplicate a rule to open a paused draft. Drag or tap steps to add them in supported execution order. Swap two button paths by dragging or pressing ⇄.
- **Inbox** supports 30 saved replies. Check the draft after inserting `{username}` and before sending. Notes stay in the dashboard and are excluded from DMs and Sheets exports. Notifications are in-app only. Earlier messages may appear unread after migration because they lack read receipts.
- **Message history → Delivery issues** lists up to 30 errors and deliveries pending for 15 minutes. Check Instagram before recording an outcome. Reconciliation never resends a message. After 24 hours an unresolved opening stops blocking fresh comments. The original comment remains deduplicated.
- **Upgrades** retain the original D1 binding and admin password. Tables are added on first request. Each established deployment is bound to one account. Use a separate Worker and D1 for another account.

## Dashboard features

- **Automations** supports post and Reel comments, live comments, DM keywords and fallback, story replies and mentions, conversation starters, referral links and ads. Each user gets one opening per rule by default. DM keyword matches take precedence over fallback.
- Pick from the latest ten posts, enter a media ID or bind to the next post. The next-post check looks for the first new item among the latest ten on comments and every five minutes. Match any text or exclude comma-separated terms.
- Add a second opening for a randomized 50/50 A/B test. Add up to five lines for a public reply. One line is picked at random only after Meta accepts the opening DM.
- Branch on up to two Quick Replies. Optional follow checks allow one invitation and one retry. An unavailable status continues by default. Disable fail_open for strict checks. Specify why you collect email so recipients can consent or type SKIP. Delays and one non-click reminder require interaction and expire after 24 hours. The one-minute timer processes up to six scheduled jobs per run within the database query budget. Cleanup and busy queues can delay delivery.
- Optional tracking redirects the first HTTPS link of the final message. CTR counts unique visited links over tracked deliveries. Known preview bots are filtered, but visits do not prove human engagement. Cards separate opening DMs, Quick Replies, clicks and public replies. Global totals count opening and second DMs.
- **Meta tools** requires the corresponding [webhook fields](https://developers.facebook.com/documentation/instagram-platform/webhooks/fields) in your Meta app. Enable `live_comments`, `messaging_postbacks` and `messaging_referral` before subscribing. Publishing one to four active starters replaces existing questions. Ad triggers depend on an incoming `ad_id`. Availability varies by login type and permissions.

## Optional integrations

- **Outgoing webhook** sends background HTTPS POST requests to n8n, Make or Zapier. Select `automation.triggered`, `button.clicked`, `email.collected` or `tag.added` (new matching hot tags). JSON includes `id`, `timestamp`, `event`, `user_id`, `username`, `automation_id`, `automation_name`, `message` and optionally `email` or `tag`. Tests use `test`. Verify `X-DropDM-Signature` against `sha256=` followed by lowercase HMAC-SHA256 hex over the exact body. Deduplicate by event ID. Webhooks retry once with the same event ID on short 429 or 5xx responses.
- **Telegram** uses a BotFather token and a chat ID. Start the bot before testing. Notify on collected email, keywords or new tags. Explain data transfers to your contacts.
- **BYOK** supports Gemini, OpenAI, Anthropic Claude and xAI Grok. Enter a key or open the panel with a saved key to load the provider’s model list. Choose a text model or use **Enter manually** if listing is unavailable. Listing generates no reply and does not verify quota. Only unmatched, eligible text DMs go to your provider with the FAQ. Limit one request per person per minute within 24 hours. Configure a default reply for failures. STOP, paused contacts and ongoing flows take priority. Providers may charge.

## v0.4.0 · System health

- [Upgrade an existing deployment](docs/UPGRADE.md) · [Estimate free usage](https://dropdm.aeonavis.io/en/#capacity)
- Each rule can accept new events after 1, 6, 12, 24, 72, 168 or 720 hours with `repeat_hours`. Zero keeps once per contact. The same comment stays blocked. A failed first send no longer blocks a fresh event.
- System health shows installation-level quota estimates, scheduled jobs and signed events. Hourly profile checks cannot verify delivery. Telegram connectivity and 80% usage alerts are opt-in.
- Download encrypted rules using a separate password. Imports create paused copies. Use D1 Time Travel for full recovery. Optional retention is off by default. Erasure removes history, deduplication and tracking links but retains STOP records.

- **Upgrades** require the original D1 binding, salt and admin password. Migrations run on first access. Update the Meta callback and MCP clients when changing Worker URLs. Keep one scheduler active. Existing encrypted settings need the original password. A fresh installation uses its own D1.

## Troubleshooting missing DMs

Comment from another account and select **Message history → Refresh**. Expand a row to inspect the last 20 `POST /webhook` requests. Each receipt shows the request size, signature check, HTTP status and up to 20 event summaries. Raw bodies and signatures are excluded.

- No new row? Check the callback URL, `comments` field and account subscription in [Unified Login setup](https://developers.facebook.com/documentation/instagram-platform/webhooks/setup).
- HTTP 403 with a signature error? Check **App settings → Basic → App Secret** in the sending app. Select **Update App Secret only** in step 2 to keep your current access token. The Verify Token is only used for the GET challenge.
- HTTP 200 acknowledges receipt. [Comment IDs](https://developers.facebook.com/documentation/instagram-platform/webhooks/examples) can arrive as `value.id` or `value.comment_id`. Check the matching result, the separate Meta HTTP status and any delivery error in message history.

## How it works

- `src/index.ts` serves the Hono API and the single-page dashboard in `src/ui/`. Alpine.js and Tailwind load from a pinned CDN with integrity checks. The browser needs network access. Admin cookies are signed, HttpOnly, SameSite=Strict and expire after 12 hours.
- `src/storage.ts` initializes [schema.sql](schema.sql). D1 stores the three Meta fields as an AES-GCM ciphertext with a random IV and an HKDF key derived from the admin secret and a random installation salt. After changing the password, use the previous password in System health to re-encrypt settings. Rotate MCP access separately. The verify token, rules, usernames, IDs, delivery history and opt-outs are stored in D1. Restrict database access and decide how long to retain this data.
- `src/meta.ts` verifies HMAC-SHA256 over the raw webhook body. It processes signed events with `waitUntil` and uses the [Instagram API](https://developers.facebook.com/docs/instagram-platform/) with Graph API v22.0. After trimming surrounding whitespace, DropDM routes `IGA` tokens to `graph.instagram.com` and checks `/me?fields=id,username,account_type`. All other tokens, including `EAA`, use `graph.facebook.com` and `/{account}?fields=id,username`. Both routes use `/{account}/messages` for private replies and follow-ups. Turkish-aware substring matching gives media-specific rules priority, then the oldest matching active rule wins.
- D1 reserves each step before sending. Each comment can trigger it once. Quick Replies are bound to the sender. Pausing or deleting a rule blocks pending follow-ups. A standalone `STOP` or `DURDUR` DM permanently suppresses future automation for that sender. Deleting a rule preserves delivery history.
- Only explicit 429 rejections with a wait up to two seconds retry once for opening and final DMs. Ambiguous sends do not retry. Large batches can hit Worker limits. Review Meta's [messaging rules](https://developers.facebook.com/docs/messenger-platform/send-messages/) and check the two-step format with your live account. If Meta rejects it, use the single-message option.

## Connect AI

Generate a key in **Connect AI (MCP)**. Copy it immediately. Only a SHA-256 hash persists. Rotation or revocation invalidates existing access. Never put configurations containing a key in source control or chat. The client can read logs and create or change automations. Review write requests and treat log content as untrusted.

- **Antigravity** uses mcp_config.json via View raw config. **Gemini CLI** uses ~/.gemini/settings.json. Merge client-specific JSON into mcpServers and restart. [Visual guide](docs/MCP.md)
- **Cursor** uses the copied JSON in `~/.cursor/mcp.json`.
- **Claude Desktop** uses `claude_desktop_config.json` and [mcp-remote](https://github.com/punkpeye/mcp-remote) through Node.js and npx. Merge with existing entries and restart the client.
- **ChatGPT** uses the HTTPS `/mcp` URL, OAuth and dynamic registration (DCR) in an eligible custom plugin workspace. The JSON is for a plugin's `.mcp.json` file. In the web interface paste the URL, then approve access in DropDM. Only the [stable ChatGPT callback](https://developers.openai.com/plugins/build/auth) is accepted. One ChatGPT grant lasts 24 hours. Reconnect after expiry. The separate Responses API example is a request fragment for developers.

`/mcp` supports stateless Streamable HTTP POST with JSON-RPC 2.0, Bearer credentials, JSON responses, and MCP revisions 2025-03-26, 2025-06-18 and 2025-11-25. The six tools are `list_automations`, `create_automation`, `update_automation`, `toggle_automation`, `get_stats` and `list_recent_logs`.

## Local development

Use Node.js 24 and npm. Copy `.dev.vars.example` to `.dev.vars` and set a local password for development. Never commit that file. Tests use temporary credentials.

```sh
npm ci
npm test
npm run dev
```

Smoke tests run the Wrangler dry-run bundle in Miniflare with a local D1 database and mocked outbound Graph calls. No real DM is sent. Use the deployment button for a new installation. CLI deployments require the actual D1 database ID and a configured Worker secret.

## Support the project

[Hasan Yahşi](https://github.com/hasanyahsitr) develops DropDM as an open-source project under the MIT license.

[Report an issue](https://github.com/hasanyahsitr/dropdm/issues) · [GitHub Sponsors](https://github.com/sponsors/hasanyahsitr)
