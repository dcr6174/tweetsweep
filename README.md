<p align="center">
  <img src="assets/tweetsweep-logo.svg" alt="TweetSweep: private timeline cleanup" width="680">
</p>

### Your history. Your choice. A cleaner timeline.

**Delete unwanted tweets, replies, and reposts on X (Twitter) with a free, open-source cleanup toolkit.** Search your archive privately, protect what you want to keep, then review your cleanup queue. Use X directly for individual actions, or choose an experimental archive cleanup method for your own posts and replies.

**Archive review is free and offline. X may charge for optional API requests.**

## Start here

1. **[Download the project ZIP](https://github.com/dcr6174/tweetsweep/archive/refs/heads/main.zip), unzip it, and open `TweetSweep.html`** in a desktop browser. No installation required. Click **Try sample data** to see it with fictional posts.
2. **[Request your X archive](https://help.x.com/en/managing-your-account/how-to-download-your-x-archive).** In X: **Settings and privacy → Your account → Download an archive of your data**. X can take a few days to prepare it.
3. **Unzip the archive.** Choose **Choose tweets.js** and select `tweets.js` and any numbered parts from the archive’s `data` folder. Add `like.js` if you also want to review likes. Select only these files, not your full ZIP or messages.
4. **Review first.** Search by keyword or type and mark posts **Keep** to protect them. **More options** holds dates, sorting, and the review queue.
5. **Act on X when ready.** Select **Delete on X** on a post, then choose **⋯ → Delete** on X. Use the corresponding controls for reposts and likes. Return to TweetSweep and mark it done yourself. **Deleting a post on X is permanent.** The app does not independently verify your marks.

> To resume later, **Export review plan** before closing the page. Reopen the same archive parts, then **Restore plan**. The plan contains IDs, X links and review status, but no post text. Treat it as private.

## What works today

| Feature | Current behavior |
|---|---|
| Archive import | Post and like files, including numbered parts; detects duplicates, preserves IDs as strings |
| Find candidates | Search, inclusive date range, type, attachment/link indicators, newest/oldest sort |
| Review | Protect items, queue an item or filtered page, record your own completion, export and restore |
| Cleanup | Individual handoff to X for posts, replies, reposts and likes; no background mutations |
| Privacy | On-device parsing; no analytics, client credentials, cookies, remote previews, or persistent storage |
| Free archive cleanup (experimental) | A separate console script uses visible X controls for posts and replies in an archive. No developer token. |
| API batch cleanup (experimental) | Offline dry run, then optional confirmed deletion of up to 25 queued posts/replies through the official X API. Reposts and likes still use X manually. |

## Free archive cleanup: browser console (experimental)

**This deletes your own posts and replies permanently.** Keep a backup ZIP before you start. X [does not permit non-API website automation](https://help.x.com/en/rules-and-policies/x-automation), so this method can put your account at risk. For a platform-supported route, use the official API or delete manually on X. This script has been tested against a simulated browser flow, not verified against a live X account.

1. Sign in to your own account on **x.com**, set its display language to English, and open your profile’s **Posts** tab.
2. Review and copy the contents of [`TweetSweep-console.js`](TweetSweep-console.js). Open **F12 → Console** in your own X profile, paste the script, and press Enter.
3. In the **TweetSweep · Archive cleanup** panel, select your `tweets.js` and any numbered parts. Confirm the handle and the number of posts identified. Nothing is deleted during import.
4. If you intend to delete the entire identified set, type the exact phrase shown, then click **Delete reviewed archive posts**. Keep both tabs open. Use **Stop** to stop starting new deletions.
5. **Save result** to keep the list of confirmed, skipped, uncertain, and unattempted IDs. If X can’t confirm ownership or deletion, the script stops. Check that item manually before skipping it and reconfirming the remaining set.

This mode uses the visible post menu and X confirmation dialog. It does **not** request API keys, read cookies, access tokens, bypass rate limits, or call private endpoints. It can open old post URLs from the archive, but cannot guarantee a complete wipe: reposts and likes are excluded, some old posts may no longer open, and a recent post may be absent from your archive. If you mean deleting the account itself, use [X’s deactivation instructions](https://help.x.com/en/managing-your-account/how-to-deactivate-x-account) instead.

## Optional: delete a reviewed batch through the official X API

The standalone HTML never deletes anything. The separate terminal command is **experimental**, tested with simulated X responses rather than a live account. Only use it with a disposable test post first. X API access and any charges are managed by X, not TweetSweep.

1. In TweetSweep, leave only the posts/replies you want to remove in **Cleanup queue**, then **Export review plan**. Start with one test post.
2. With Node.js 20.3+, run the offline preview. It prints the exact X links for queued posts/replies and skips likes and reposts. It cannot contact X.

   ```sh
   node cli/cleanup.mjs ~/Downloads/tweetsweep-review-plan.json
   ```

3. To enable deletes, you need an app in the [X Developer Console](https://developer.x.com/), API access/credits, and an **OAuth 2.0 user access token** for your own X account with `users.read`, `tweet.read`, and `tweet.write`. App-only bearer tokens don’t work. See the [official authentication guide](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code) and [pricing](https://docs.x.com/x-api/getting-started/pricing).
4. Supply the token to your local terminal as the `TWEETSWEEP_X_TOKEN` environment variable, preferably through a local secret manager. Don’t share it, commit it, or paste it into online tools. From that terminal, run:

   ```sh
   node cli/cleanup.mjs ~/Downloads/tweetsweep-review-plan.json --apply YOUR_HANDLE
   ```

5. The command checks the account and ownership of every ID. It then asks you to type the exact confirmation phrase. Deletion is permanent. Cancel by pressing Enter without the phrase, or stop with Ctrl+C. The command reports only X-confirmed successes and stops without retrying on an ambiguous result. Check uncertain posts directly on X.

### Good to know

- This is an **archive snapshot**, not a live account scanner. Newer posts won’t appear until you download an updated archive. A link can lead to a deleted, private, or unavailable post.
- Reposts are labeled **Likely reposts** when detected from archive fields or text. If a repost opens the wrong item or is unavailable, review it from your profile on X rather than acting on the wrong post.
- Like records usually don’t have a reliable date or full content. Date-range filters exclude undated items. We don't load videos, images, or link previews from the internet.
- Supported inputs: up to 40 post/like files totaling 256 MiB, 200,000 entries, and 32 million characters of imported post text per workspace. For larger exports, review in parts and save plans separately.
- No source archive is modified. Opening an X link is an explicit browser navigation to X; X can see that visit as normal.

## Run the source

Requires Node.js 20.3+, no package installs.

```sh
npm start
# Open http://127.0.0.1:4173
npm test
npm run bundle
```

The local development server listens on loopback and only serves app assets. The bundle is a standalone, double-clickable HTML file with no external resources. See [design and privacy](docs/design.md) for the app’s behavior and boundaries.

## License

TweetSweep is independent and not affiliated with X. Licensed under [MIT](LICENSE).
