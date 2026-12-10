# chponskiy!

Interactive web application for learning Japanese and Chinese vocabulary.

Uses gamified frontend with a Django backend for managing users, tracking scores and administration.

Cool features:
- Player matches vocabulary (e.g. EN to JP on easy difficulty, or ZH to Romaji on harder difficulties) against a timer synchronized with background music, in order to score as many points as possible.
- Includes a custom Django Admin widget for bulk-importing vocabulary dictionaries from CSV (e.g., `glossary_init.csv`). This simplifies content management without manual database intervention.
- Endpoints under `api/v1/` for sending rendered HTML blocks on specific requests (e.g. `api/v1/game/easy`), or uploading game score.
- Background is animated using WebGL shaders (`static/glsl/*`) via PixiJS.

Tech:
- Backend: Python 3.12, uv, Django 6.1, SQLite.
- Frontend: Bootstrap, PixiJS, Dart Sass.
- Infra: Docker.

## Setup and Installation

### Linux VPS deployment

The Compose stack runs Django behind Caddy. Caddy serves the assets collected during the image build and handles HTTPS. Gunicorn is reachable only from the Compose network. Prepare a Linux VPS with Docker and the Compose plugin, point the site's DNS to it, and allow inbound TCP ports 80 and 443.

1. Check out `django-vps`, copy the example environment file, and generate a deployment key.

```bash
cp .env.example .env.production
chmod 600 .env.production
openssl rand -hex 32
```

Set `SITE_ADDRESS` to the public hostname. Set `DJANGO_ALLOWED_HOSTS` to a JSON list containing the same hostname. Paste the generated value into `DJANGO_SECRET_KEY` and keep that value for future deployments.

2. Build and start the services, then create the admin account interactively.

```bash
docker compose --env-file .env.production up -d --build --wait
docker compose --env-file .env.production exec backend python manage.py createsuperuser
docker compose --env-file .env.production exec backend python manage.py check --deploy
```

3. Sign in at `/admin/`, open **Glossary items**, and import `glossary_init.csv` before playing. Import it once for a fresh database. Verify the home page and play a round over HTTPS.

The `database` volume holds SQLite, and `caddy-data` holds certificates. Keep both when replacing containers. Use the same Compose project name on future deploys so the services reuse their volumes. Django enables HSTS for the site hostname. The deployment check may report `security.W005` and `security.W021` because subdomain-wide HSTS and browser preloading are left off.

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

**VPS verification.** The upgraded stack built on Linux from source without a local SQLite database or generated frontend assets. A browser run over local HTTPS covered admin import, registration, a timed round, score submission, the leaderboard, and the learner profile. The users, glossary, score, and test certificate authority survived container recreation. Public DNS and certificate issuance remain to be checked on the actual VPS.
