# Research & design

TweetSweep separates **finding candidates** from **making permanent changes**. The archive is better for historical search than a limited live feed, but not necessarily up to date. The design makes Keep distinct from Queue, and treats completion as self-reported.

| Approach | Useful idea | Decision |
|---|---|---|
| [Tweet Removal Tool](https://github.com/iteratequickly/Tweet-Removal-Tool) | Review cards and explicitly select individual items | Keep the review pattern. Do not inject scripts into X or reuse signed-in cookies/private requests. |
| [Cyd](https://cyd.social/docs/desktop/x/delete/) | Start from an archive and make deletion state legible | Import only the necessary files; show counts for protected, queued, and self-reported completion. |
| [Semiphemeral](https://github.com/micahflee/semiphemeral) | Preserve exceptions instead of treating everything as disposable | First-class Keep state; bulk queuing never overrides it. |
| [x-cleanup](https://github.com/SeeMyPing/x-cleanup) | Combine archive history and an official API | Use read-only import plus native handoff initially. Document the optional API path separately. |

## Why there is no signed-in extension mode

[X’s automation rules](https://help.x.com/en/rules-and-policies/x-automation) prohibit non-API website scripting and require clearly explaining that bulk deletion cannot be undone. A local extension can still have sensitive account access. TweetSweep requests no browser permissions and deliberately does not copy the reference’s signed-in session and private endpoint approach.

## Threats and controls

- Archive JS wrappers are stripped with an anchored allowlist; the remaining array is read by `JSON.parse`, never evaluated.
- Input names are limited to post/like data parts. File count, total bytes, row count, and displayed text size are bounded. Archive parsing runs in a Worker.
- Archive text is inserted with `textContent`. Raw archive links and remote media aren't loaded. Open buttons are generated from validated numeric-string IDs using a fixed X origin.
- Content Security Policy denies programmatic network requests and inline content in the source app; the offline bundle allows only its two known hashed assets and its in-memory parser Worker.
- Files are not stored by the app. Clicking Export saves a plan containing IDs, URLs, and review marks, not the archive. Do not send a plan to other people unless you intend to share those links.

## Official API release gates

An optional, separately shipped official mode would use [X endpoint documentation](https://docs.x.com/x-api/posts/delete-post), a user-authorized OAuth flow, and [current pricing](https://docs.x.com/x-api/getting-started/pricing). It must display the authenticated handle, validate operation and ownership, show the exact reviewed batch and candidate count, disclose irreversible deletion and applicable costs, ask for separate explicit consent for that batch, and stop on request or ambiguous and rate-limited results. Response-confirmed successes must be recorded separately from failures and never reported on a timeout. Repost and like endpoints need separate verification and correct original post IDs. A test account integration run, consent review, and fail-closed tests are required before claiming automated cleanup works.
