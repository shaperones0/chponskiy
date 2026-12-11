# Chponskiy!

Chponskiy is a single-page study app for Japanese and Mandarin vocabulary. Browse the 64-word glossary, read example sentences, play a quiz, and review words you save or miss.

## Run locally

Use Node.js 22.12 or newer.

~~~sh
npm ci
npm run build
npm start
~~~

Open http://127.0.0.1:4173. Run the build again after changing the source. The build writes the complete static site to dist/. Serve that directory over HTTP so that the browser can load JavaScript modules and glossary data.

## Study features

- **Vocabulary** searches English, Japanese, kana, Mandarin, and pinyin. Filter by level, open an entry, and save it for review. Pinyin search accepts forms with or without tone marks.
- **In context** fetches Japanese or Mandarin sentences from Tatoeba and lets you reveal their English translations. Recent lookups are cached for the current page. The bundled word bank and quizzes stay available when Tatoeba is unreachable.
- **Play** includes untimed Practice and three timed modes. Difficulty changes the number of choices and which languages or readings can appear. Missed words are added to Review.
- **Review** shows saved and missed words and personal bests for the timed modes. Words, scores, and the sound setting are stored in the browser.

## Source layout

- frontend/index.html defines the single page, and frontend/style.scss contains the Bootstrap theme and responsive layout.
- frontend/js/ separates UI rendering and input handling from filtering, sentence requests, quiz rules, media, and browser storage.
- glossary_init.csv is the editable vocabulary source. The build validates it and writes glossary.json.
- frontend/assets/ contains the original game shader, sounds, and artwork. Dart Sass compiles the styles, and PixiJS renders the animated background.

Example sentences and translations are provided by [Tatoeba](https://tatoeba.org/) through its [public REST API](https://api.tatoeba.org/). Each example links to the source sentence and shows the contributor and license provided by the API.

## GitHub Pages

In the repository's **Settings → Pages**, select **GitHub Actions** as the source. Run **Publish frontend to GitHub Pages** manually from **Actions** on the frontend branch. The workflow builds and uploads dist/. Its relative asset URLs support the project repository path.

See [Testing](TESTING.md) for the recorded browser scenarios.
