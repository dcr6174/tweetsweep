# Design and privacy

TweetSweep keeps finding candidates separate from making permanent changes. Your archive is a snapshot, not a live account scanner. The browser app distinguishes Keep, Queue, and self-reported completion.

## Archive mode

- Only post and like files are accepted. JSON is parsed as data; archive JavaScript is never run.
- Parsing runs in a Worker with file and record limits. Post text is rendered literally and no remote media is loaded.
- No analytics, logins, or persistent storage. An exported plan contains IDs, links, and review marks, not the post text.
- Opening a post is an explicit navigation to X. Deletion, unlike, and undo repost are available on X for supported items.

## Official API mode (experimental)

- Offline preview is the default and no network request is made.
- Apply is opt-in, interactive, and limited to 25 queued posts and replies. Keep and Done marks are respected; likes and reposts are excluded.
- The token and candidate IDs are sent only to the fixed official API origin. Redirects are disallowed. Account and post ownership are checked before confirmation. The token is not logged or written by the app.
- Deletes are sequential. The run stops after any ambiguous response without retries. A successful response must explicitly indicate deletion. The results distinguish confirmed IDs, the uncertain item, and items never attempted.
- Simulated API tests cover successful confirmation, cancellation, wrong account, foreign posts, reposts, limits, and ambiguous failures. No live delete was performed when developing or testing this version.
- See [X’s automation rules](https://help.x.com/en/rules-and-policies/x-automation) and [official delete endpoint](https://docs.x.com/x-api/posts/delete-post).

## Free browser console mode (experimental)

This separate bundle runs only on the current user’s own x.com profile and identifies its owner from the visible profile link. It parses archive data without executing it. No change is possible before a typed account-and-count confirmation. Each post must have an exact URL and owner match before the visible X Delete menu and confirmation are selected. A recognized X success banner is required before the result records a deletion. Uncertain results stop the run; only a user can explicitly skip and reconfirm the remaining list. Reposts, likes and deletion of the account itself are out of scope. The browser helper does not use cookies, tokens, private API calls or anti-bot workarounds.
