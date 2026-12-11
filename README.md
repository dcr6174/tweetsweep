<p align="center">
  <img src="assets/tweetsweep-logo.svg" alt="TweetSweep: private timeline cleanup" width="680">
</p>

# TweetSweep

**Delete your own tweets and replies from your X (Twitter) archive for free.** Pick your archive, check the count, and start cleanup from your browser. No app to install, no API key, no upload.

> **Deletion is permanent.** Keep your original X archive as a backup.

## Delete tweets from your archive

1. **Get your archive.** In X, go to **Settings and privacy → Your account → Download an archive of your data**. Once it’s ready, unzip it and find `data/tweets.js`.
2. **Open your X profile.** Sign in to the account you want to clean up. Open your profile’s **Posts** tab with X displayed in English.
3. **Copy and run the script.** Open [`TweetSweep-console.js`](TweetSweep-console.js), click **Raw**, and copy the full file. Back on your X profile, press **F12 → Console**, paste it, and press **Enter**.
4. **Choose your archive.** In the TweetSweep panel, select `tweets.js` and any numbered parts. Check the account and post count. Nothing is deleted when you import the files.
5. **Start cleanup.** Type the confirmation phrase shown, then click **Delete reviewed archive posts**. Keep both tabs open while it runs.

Click **Stop** to stop starting new deletions. Click **Save result** to see what X confirmed, what was skipped, and what’s left.

## Want to keep some posts?

[Download TweetSweep](https://github.com/dcr6174/tweetsweep/archive/refs/heads/main.zip), unzip it, and open `TweetSweep.html`. Choose your archive, search for a post, and click **Delete on X** to review and remove it on X. There’s a **Try sample data** button if you want to look around first.

## More

- [Official X API setup](docs/official-api.md)
- [How TweetSweep works](docs/design.md)
- [MIT license](LICENSE)

TweetSweep is independent and not affiliated with X.
