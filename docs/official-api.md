# Delete a reviewed batch with the official X API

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
