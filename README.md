# Reddit Thread Summary

A Tampermonkey / Violentmonkey userscript that puts an AI **TL;DR of the discussion** at the top of a Reddit thread. It is meant to be read on a phone: a short orientation when useful and one list of the important things people said or tried.

It starts on its own when a thread opens. There is no button to press. Moving from one thread to another inside Reddit (the site does that without a full page load) starts a new summary, and opening a thread you have already summarized is instant for six hours.

The card is part of the page, like a stickied comment, not a floating box over the text. A small **AI TL;DR** label marks it so it is not mistaken for a moderator comment.

## What you get

The header uses the thread's real comment count:

**TL;DR of the discussion (86 comments)**

Someone's Pixel camera keeps blowing out night shots. **The consensus is that locking exposure on the dark part of the scene, not Night Sight, fixes it.** A few people still prefer a third-party camera app.

- **Exposure lock:** Tap the dark area and drag exposure down; `u/ada` said Night Sight was making the streetlights bloom.
- **App alternative:** `u/linus` got cleaner frames in **Open Camera** at manual ISO 200.

Tips, evidence, disagreements, and caveats share one list, with no fixed bullet count or mandatory closing paragraph. A brief thread may only need a sentence. Existing saved recaps display in the same layout when reopened, without another model call; previously clipped details cannot be recovered from the saved copy. Names are taken from the thread. A username not present in the source is replaced with “a commenter.”

## Install on Lemur (OnePlus and other Android phones)

Lemur is a Chromium browser and can install Chrome extensions.

1. Open Lemur.
2. Open the extensions menu (the grid icon) and choose the Chrome Web Store. You can also open the store link directly.
3. Install one of these, then confirm the prompt:
   - [Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
   - [Violentmonkey](https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag)
4. In Lemur, open the install link:

   <https://raw.githubusercontent.com/mongkokman91/reddit-thread-summary/main/reddit-thread-summary.user.js>

5. The extension will ask to install **Reddit Thread Summary**. Confirm it.
6. Open any Reddit thread. The first time, paste a Gemini API key when asked.

The same install works in desktop Chrome, Edge, and other Chromium browsers with Tampermonkey or Violentmonkey. The script runs on thread pages (`/r/<sub>/comments/<id>`) at `www.reddit.com`, `old.reddit.com`, `new.reddit.com`, `sh.reddit.com`, and `m.reddit.com`.

## Gemini API key

The summary is generated with your own key. The script does not ship with one.

1. Open [Google AI Studio](https://aistudio.google.com/apikey) and sign in.
2. Create an API key. Google's free tier is enough for reading threads.
3. Paste it into the prompt the first time a thread loads, or use the menu command below.

The key is stored with `GM_setValue` in the userscript manager on your device. It is sent only to `generativelanguage.googleapis.com`, as the `x-goog-api-key` header.

New thread and individual feed recaps default to **`gemini-4-hydrogen`**. Home and subreddit digests default to **`gemini-helium`**. Quotas vary by project.

| Model | Plan | What to expect |
| --- | --- | --- |
| `gemini-helium` | Free tier | Home and subreddit digest default. |
| `gemini-3.8-flash` | Free | Optional Flash preset. |
| `gemini-3.5-flash-lite` | Free | Automatic fallback and optional primary model. |
| `gemini-4-hydrogen` | Free | Individual recap default. |
| `gemini-4-neon` | Paid | Needs a paid Gemini API plan. |
| `gemini-4-carbon` | Paid | Needs a paid Gemini API plan. Strongest of the presets. |

Gemini 4 and 3.8 Flash think before they answer, and the high setting is slow on a phone. The script asks 3.8 Flash, Hydrogen, and Neon for thinking level **low**, and Carbon for **medium**. Flash-Lite stays on **minimal**, the fastest level it has.

When Helium, Hydrogen or 3.8 Flash is busy or rate-limited, the script can retry with Flash-Lite without changing the saved model.

## Settings

Open the userscript menu from Lemur's extensions grid: Tampermonkey or Violentmonkey, then **Reddit Thread Summary**. The model you are using has a check mark.

- **Set Gemini API key** — replace or clear the key. Clearing the field and accepting deletes it.
- **Use gemini-3.8-flash (free, ~20/day)**
- **Use gemini-3.5-flash-lite (free, ~500/day)**
- **Use gemini-helium (free tier, digest default)**
- **Use gemini-4-hydrogen (default, free tier)**
- **Use gemini-4-neon (paid)**
- **Use gemini-4-carbon (paid)**
- **Custom model id…** — paste any other model id. Type `default` to go back to `gemini-4-hydrogen`.
- **Feed recaps** — on by default. Turn it off to stop the boxes under feed cards.
- **Set feed model** — choose a feed model. Type `default` to reset.
- **Subreddit digest** — on by default for individual subreddits. Excludes r/popular and r/all.
- **Home feed digest** — on by default for Home.
- **Digest on custom feeds** — on by default. A digest on your multireddits, such as `/user/you/m/ai`, `/me/m/ai`, and `/r/a+b+c`.
- **Clear saved summaries** — forget the six-hour cache.
- **Refresh this summary** — fetch the thread and write a new TL;DR.

On the card itself:

- A small line under the title says which model produced the summary.
- **↻** refreshes the thread you are reading.
- **▾ / ▸** collapses or expands the card. That choice is remembered. The card starts expanded.
- If the key is missing or Gemini rejects it, **Set API key** is on the card.
- If a model is out of free requests or not on the free tier, the card says so. 3.8 Flash retries on Flash-Lite by itself. The other presets offer **Use gemini-3.5-flash-lite**.
- Other failures (network, Reddit blocking a logged-out NSFW post) show a short reason and **Try again**.

A saved summary shows how old it is (`saved 2h ago`). Refresh replaces it.

## Feed recaps

On home (For You and Following), r/popular, r/all, a subreddit listing, and search results, a short **AI recap** sits under each post card on new Reddit (including the phone layout) and old Reddit. It is 2–3 sentences about the comments plus one or two takeaway bullets, so you can skip opening the thread.

Recaps are not written for the whole page at once. A card is summarized only after it has stayed on screen for about a second; scrolling past cancels that. Posts with fewer than about 5 comments are skipped. Requests are queued, two JSON fetches at a time, and Gemini calls stay at about 10 per minute. A rate limit waits and retries with backoff.

Individual feed recaps default to **`gemini-4-hydrogen`**. Use **Set feed model** to choose a different model or **Feed recaps** to turn them off.

Each box is labeled **AI recap**, follows the light or dark theme, and collapses when you tap the label. Taps on the box stay on the box and do not open the post.

A recap is saved per post for six hours. Opening that thread shows the saved recap in the TL;DR panel immediately, then replaces it with the full discussion summary. A full summary saved from a thread is reused as the feed recap, so that post is not sent to Gemini twice.

## Home, subreddit, search and custom feed digests

The digest looks for what a reader would miss by reading the post alone. It favors specific workarounds, exceptions, corrections and outcomes. A finding must cite a reply that adds information, and the first **↗** opens the supporting comment. The script skips post-only summaries.

The digest reviews up to 25 eligible posts. It reads nested replies and ranks candidates before selecting up to 12 comments per thread. A useful low-score correction can outrank a popular reaction. Parent comments stay with follow-ups when available. Search uses loaded results within the date filter. Expand the uncovered threads to see what was skipped.

Gemini drafts and reviews findings in batches. The script checks source links against the sampled evidence and retries omissions. A connection across discussions needs support from both readings. Each pass can use API quota. Results are cached for up to six hours, and unchanged discussions can be reused when the feed order changes. **↻** requests a fresh digest.

Home and individual subreddit digests try `gemini-helium` first. Search, custom feeds and recent comment recaps start with `gemini-3.5-flash-lite`. If a model is unavailable, the script can try the remaining presets in order of Flash-Lite, Hydrogen and 3.8 Flash. Each has its own limits. **Flash-Lite only** keeps these recaps on Flash-Lite.

## Recent comments

Open a subreddit's **Comments** link to see its newest 10, 25, 50 or 100 comments. The script automatically ranks that batch by score. Ties keep Reddit's original order, and comments without visible scores come last. Changing the batch size fetches the newest comments again.

For automatic recaps, the script checks community metadata with your Reddit session. It uses the loaded comments that Reddit labels public and checks the community, comment ID and permalink. It skips gated communities, hidden or removed comments and AutoModerator. There is no second request for a comment listing.

Gemini receives eligible comment text, thread titles, dates and local reference numbers. The script adds the inline ↗ links locally. The **Subreddit digest** option controls automatic comment recaps. **↻** manually sends readable comments from the current batch to Gemini without automatic public verification.

If a model reaches its daily quota, the script pauses requests to that model for digests and comment recaps until the daily reset. If no model can finish, the panel explains the problem. It never substitutes raw comments for a recap.

## Infinite scroll

**Disable infinite scroll** is on by default. On new Reddit (www, the phone layout, and the other shreddit hosts) the feed no longer loads the next page by itself. A **Load more posts** button at the bottom loads the next batch when you tap it. Old Reddit already has next and previous page links, and those are left as they are. Turn the menu item off to go back to Reddit's automatic loading.

## Updates

`@updateURL` and `@downloadURL` point at the raw script on `main`:

`https://raw.githubusercontent.com/mongkokman91/reddit-thread-summary/main/reddit-thread-summary.user.js`

Tampermonkey and Violentmonkey check that URL on their own schedule (Tampermonkey: the extension's settings, "Check for userscript updates"). **An update is installed only when `@version` in the file is higher than the installed version.** Editing the script on `main` without bumping `@version` does not roll out. The version in this repo is `1.1.54`.

Reddit's post list and thread JSON are requested from the page itself, with the browser session, because the extension request on Android was getting a 403 even while you were logged in. If that is blocked, the script tries the extension and then old Reddit. A digest can still be written from the posts already on the screen. A 403 says it could not load that subreddit's post list, and mentions NSFW or quarantine only when the post is actually marked that way. The digest heading, refresh button, and collapse caret stay on one line.

## Optional phone fallback

When eligible Gemini requests run out of capacity, a paired phone can summarize individual threads, feed cards, subreddit comment listings and discussion digests. The phone processes one discussion at a time. It must return a paraphrase with supporting IDs. The script checks the IDs against the same discussion, screens unsupported figures, and retains the existing digest and comment link checks. Old quote-only results are ignored. A listing samples up to eight discussions and shows up to four verified takeaways.

Use **Pair on-phone comment backup** in the userscript menu, then **Test on-phone comment backup**. The script accepts the local model service’s 48-character hex pairing key or an eight-digit, single-use code from a compatible temporary pairing helper on `127.0.0.1:37355`. Pair each script separately. The key stays in userscript storage. Use **Disable on-phone comment backup** to forget it. Flash-Lite-only mode excludes the phone.

The local service needs to be running and reachable at `http://127.0.0.1:37354/v1/chat/completions` as `qwen-phone`. With an already authorized Android device, `adb forward tcp:37354 tcp:37354` connects the desktop to the phone’s loopback port. Reconnect after an ADB disconnect and restart the model if Android stops it. Keep the server bound to loopback and require authentication. The script installs no model. Processing uses phone resources and may be slower with the screen off or multiple requests queued.

If no backup succeeds, the recap card offers a retry.

## Privacy

Home, subreddit, search and custom feed digests send sampled post and reply text to Google for drafting and review. **Home feed digest**, **Subreddit digest** (also controls search and comment recaps) and **Digest on custom feeds** control automatic digests.

For each uncached thread or feed post the script requests that post's `.json` (title, post body, link, and a trimmed set of high-score comments and replies) and sends that text to Google's Gemini API. Reddit cookies are included on the thread request so a post you can already see while logged in (NSFW, quarantined) can be summarized. The API key and cached summaries stay in the userscript manager's storage.

## Files

- `digest.test.cjs` — run `node digest.test.cjs` from the repository root to test digest selection, citations, retries and cache behavior.

- `reddit-thread-summary.user.js` — the whole script. No build step.
