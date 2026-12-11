# Chponskiy!

Chponskiy is a sentence translation game for Japanese and Mandarin. Pick a level, choose the correct translation, and review the sentences you save or miss.

## Run locally

Use Node.js 22.12 or newer.

~~~sh
npm ci
npm run build
npm start
~~~

Open http://127.0.0.1:4173. Run the build again after changing the source. Serve the built `dist/` directory over HTTP so the browser can load JavaScript modules.

## Study features

- **Play.** The original four levels, colors, soundtrack, and time-based scoring now use sentence pairs from Tatoeba. Practice is untimed, Easy asks for English translations, and the higher timed levels vary the translation direction and offer more choices. Missed sentences go to Review.
- **Sentences.** Search by a word or phrase and choose Japanese, Mandarin, or both. The same choice sets the language for new rounds. Reveal English translations or save sentences for later. Search requests run on demand and repeated lookups reuse their results.
- **Review and Leaderboard.** Revisit saved or missed sentences, reveal their translations, and remove entries you have learned. The game saves review entries, language and sound settings, and the top ten scores per timed level in your browser. The leaderboard tracks the sentence game from its first completed round.

The game fetches a batch of direct English sentence pairs from Tatoeba for each selected language and builds questions locally. A previously downloaded batch can be reused after a refresh if Tatoeba is unreachable. The game shows a retry message when a first visit cannot fetch a usable batch.

## Source layout

- `frontend/index.html` and `frontend/style.scss` contain the single-page interface and original Bootstrap theme.
- `frontend/js/` separates UI rendering and input handling, Tatoeba access, quiz rules, media, and browser persistence.
- frontend/assets/ contains the original game shader, sounds, and artwork. Dart Sass compiles the styles, and PixiJS renders the animated background.

Example sentences, game prompts, and translations come from Tatoeba. Search and review entries link to the original sentences and translations and show the contributors and licenses supplied by the API. [Tatoeba](https://tatoeba.org/) · [Public REST API](https://api.tatoeba.org/)

## GitHub Pages

In the repository's **Settings → Pages**, select **GitHub Actions** as the source. Run **Publish frontend to GitHub Pages** manually from **Actions** on the frontend branch. The workflow builds and uploads dist/. Its relative asset URLs support the project repository path.

See [Testing](TESTING.md) for the recorded browser scenarios.
