# chponskiy!

Interactive web application for learning Japanese and Chinese vocabulary.

Uses gamified frontend with a Django backend for managing users, tracking scores and administration.

Cool features:
- Player matches vocabulary (e.g. EN to JP on easy difficulty, or ZH to Romaji on harder difficulties) against a timer synchronized with background music, in order to score as many points as possible.
- Includes a custom Django Admin widget for bulk-importing vocabulary dictionaries from CSV (e.g., `glossary_init.csv`). This simplifies content management without manual database intervention.
- Endpoints under `api/v1/` for sending rendered HTML blocks on specific requests (e.g. `api/v1/game/easy`), or uploading game score.
- Background is animated using WebGL shaders (`static/glsl/*`) via PixiJS.

Tech:
- Backend: Python 3.12, uv, Django, SQLite / PostgreSQL.
- Frontend: Bootstrap, PixiJS, Dart Sass.
- Infra: Docker.

## Setup and Installation

### Docker deployment

The project includes a Docker Compose configuration (`compose.yml`) for deployment.

1. Clone the repository.
2. Build and run the containers:
```bash
docker compose up --build
```

### Local deployment

1. Clone the repository and navigate to the project directory.
2. With Node.js 22.12 or newer, install and build the frontend assets:
```bash
npm ci
npm run build
```

3. Sync dependencies:
```bash
uv sync
```

4. Run database migrations:
```bash
uv run manage.py migrate
```

5. Create a superuser to access the admin panel:
```bash
uv run manage.py createsuperuser
```

6. Start the development server:
```bash
uv run manage.py runserver
```

Once the server is running, you can log into the admin panel (`/admin`) and use the CSV upload widget to initialize the dictionary with `glossary_init.csv`.

## Academic project plan

The frontend submission will live on `main` and publish to GitHub Pages. The `django-vps` branch will keep the full Django app for a Linux VPS. Both start from the same frontend refresh, then evolve independently.

1. **Refresh the shared frontend.** Upgrade Bootstrap and PixiJS to their latest stable releases. Replace runtime LibSass with a Dart Sass build. Check the existing layout, animated shader, sound, difficulty transitions, and leaderboard tabs in a browser before branching.
2. **Prepare `django-vps`.** Upgrade the Python lockfile to the latest compatible stable releases, including Django 6.1 and other major upgrades. Check compatibility after syncing. Make the container build from a clean checkout, give the non-root app user a persistent SQLite directory, and align static collection with the paths served in production. Verify `check --deploy` and the complete registration, glossary import, game, and score-submission flow under Linux. Recreate the container to confirm data survives, then smoke-test the VPS.
3. **Build the frontend submission on `main`.** Use one HTML page with Vocabulary, Play, and Review views. Split rendering, glossary and API access, quiz logic, and browser persistence into JavaScript modules. Make the layout usable on desktop and mobile with keyboard-accessible controls. Remove the Django runtime and VPS deployment files from this branch.
4. **Connect the study workflow.** Search and filter the bundled Japanese and Mandarin glossary. Fetch Tatoeba examples and let learners reveal the English translations. Validate lookup input, display loading, no-results, and retryable error states, render external text safely, and cache repeated lookups. Keep all four game modes playable during an API outage. Save words for review, collect missed words, and persist the review list and personal bests in `localStorage`.
5. **Verify and package the submission.** Test the Pages build under the repository URL on desktop and mobile. Document the action, expected result, actual result, and pass/fail status for the normal study flow, invalid input, persistence after refresh, API failure, no results, and safe rendering of HTML-like input. Package the complete frontend source and assets in a ZIP with its lockfile. Exclude `node_modules` and secrets. Include the repository link, a README with setup and launch instructions, a 10–15 page PDF report following the assignment outline, and a 5–10 slide presentation with screenshots and test results.

**Progress.** The shared frontend refresh is complete. Bootstrap 5.3.9, PixiJS 8.23.0, and Dart Sass 1.109.0 build from the npm lockfile. The frontend build passed on Windows and in a Linux container. Chrome checks covered the desktop and mobile layout, animated shader, sound and answer feedback in all four modes, timed-round results, and leaderboard tabs. Django collected the built assets into a fresh output directory.
