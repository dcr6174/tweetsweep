<p align="center">
  <img src="assets/tweetsweep-logo.svg" alt="TweetSweep: private timeline cleanup" width="680">
</p>

### Your history. Your choice. A cleaner timeline.

**Delete unwanted tweets, replies, and reposts on X (Twitter) with a free, privacy-first cleanup toolkit.** TweetSweep helps you find what to remove and opens each item on X for you to act on. It does not automatically delete anything in this version.

**No account connection · No archive uploads · No extension permissions**

## Start here

1. **Open `TweetSweep.html`** in a desktop browser. No installation required. Click **Try sample data** to see it with fictional posts.
2. **[Request your X archive](https://help.x.com/en/managing-your-account/how-to-download-your-x-archive).** In X: **Settings and privacy → Your account → Download an archive of your data**. X can take a few days to prepare it.
3. **Unzip the archive.** Choose **Choose archive files** and select `tweets.js` and any numbered parts from the archive’s `data` folder. Add `like.js` if you also want to review likes. Select only these files, not your full ZIP or messages.
4. **Review first.** Filter by keyword, dates, type, links or media. Mark items **Keep**, queue candidates one at a time or queue the current page. Queuing a page leaves protected and completed entries alone.
5. **Act on X when ready.** Select **Open on X** and use X’s own delete, undo repost, or unlike controls. Return to TweetSweep and mark it done yourself. **Deleting a post on X is permanent.** The app does not independently verify your marks.

> To resume later, **Export review plan** before closing the page. Reopen the same archive parts, then **Restore plan**. The plan contains IDs, X links and review status, but no post text. Treat it as private.

## What works today

| Feature | Current behavior |
|---|---|
| Archive import | Post and like files, including numbered parts; detects duplicates, preserves IDs as strings |
| Find candidates | Search, inclusive date range, type, attachment/link indicators, newest/oldest sort |
| Review | Protect items, queue an item or filtered page, record your own completion, export and restore |
| Cleanup | Individual handoff to X for posts, replies, reposts and likes; no background mutations |
| Privacy | On-device parsing; no analytics, client credentials, cookies, remote previews, or persistent storage |
| Bulk deletion | **Not available in this version.** Queuing multiple entries does not delete them. The [official X API](https://docs.x.com/x-api/posts/delete-post) is the supported route for a future opt-in bulk mode. |

### Good to know

- This is an **archive snapshot**, not a live account scanner. Newer posts won’t appear until you download an updated archive. A link can lead to a deleted, private, or unavailable post.
- Reposts are labeled **Likely reposts** when detected from archive fields or text. If a repost opens the wrong item or is unavailable, review it from your profile on X rather than acting on the wrong post.
- Like records usually don’t have a reliable date or full content. Date-range filters exclude undated items. We don't load videos, images, or link previews from the internet.
- Supported inputs: up to 40 post/like files totaling 48 MiB, and 75,000 entries per file. For larger exports, review in parts and save plans separately.
- No source archive is modified. Opening an X link is an explicit browser navigation to X; X can see that visit as normal.

## Run the source

Requires Node.js 20+, no package installs.

```sh
npm start
# Open http://127.0.0.1:4173
npm test
npm run bundle
```

The local development server listens on loopback and only serves app assets. The bundle is a standalone, double-clickable HTML file with no external resources. See [research and release decisions](docs/design.md) for why we chose the archive-first approach and what an official API release would require.

## Credits & license

TweetSweep is original, independent and not affiliated with X. The [reference extension](https://github.com/iteratequickly/Tweet-Removal-Tool) inspired the review-before-delete workflow; its implementation is not bundled. Source is licensed under [MIT](LICENSE).
