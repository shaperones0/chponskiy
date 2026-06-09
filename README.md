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
- Frontend: Bootstrap, PixiJS.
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
2. Sync dependencies:
```bash
uv sync
```

3. Run database migrations:
```bash
uv run manage.py migrate
```

4. Create a superuser to access the admin panel:
```bash
uv run manage.py createsuperuser
```

5. Start the development server:
```bash
uv run manage.py runserver
```

Once the server is running, you can log into the admin panel (`/admin`) and use the CSV upload widget to initialize the dictionary with `glossary_init.csv`.
