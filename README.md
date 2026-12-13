# Task & Category Manager

A responsive task workspace with a React and TypeScript frontend styled with Tailwind CSS, AG Grid Community, and a Laravel REST API backed by MySQL. Sign in to manage your own tasks, search titles and descriptions, and filter by category and status. The seeded categories are shared across accounts.

## Run locally

You’ll need PHP 8.4 or later with `pdo_mysql`, Composer 2, Node.js 20.19+ or 22.12+, npm, and MySQL 8 or later.

1. Clone the repository and configure Laravel.

   ```sh
   git clone https://github.com/NiloyDas789/task-category-management.git
   cd task-category-management
   composer install
   cp .env.example .env
   php artisan key:generate
   ```

2. In a MySQL administrator session, create a local database and user. Replace the example password with your own and set the same value in `.env` as `DB_PASSWORD`. The example environment already uses `127.0.0.1:3306`, database `task_category`, and user `task_category`.

   ```sql
   CREATE DATABASE task_category CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'task_category'@'127.0.0.1' IDENTIFIED BY 'change-this-local-password';
   GRANT ALL PRIVILEGES ON task_category.* TO 'task_category'@'127.0.0.1';
   ```

3. Run the migrations, seed the database, and build the React app.

   ```sh
   php artisan migrate --seed
   npm ci
   npm run build
   php artisan serve --host=127.0.0.1
   ```

4. Open [Task Manager on localhost](http://127.0.0.1:8000). For live frontend updates during development, run `npm run dev` in a second terminal and keep opening the Laravel address.

The seeder creates Work, Personal, Urgent, and Errands. With `APP_ENV=local`, it also creates five sample tasks under the local demo account.

| Local demo | Value |
| --- | --- |
| Email | `demo@example.com` |
| Password | `TaskDemo2026!` |

Register a new account to try the empty state and create your own tasks.

## API

Send `Accept: application/json` on API requests and `Content-Type: application/json` on JSON bodies. Protected endpoints require `Authorization: Bearer <token>`. Tokens expire after seven days. Signing out revokes the token used for that request.

| Method | Path | Access | Success |
| --- | --- | --- | --- |
| POST | `/api/register` | Public | `201`, user and token |
| POST | `/api/login` | Public | `200`, user and token |
| GET | `/api/me` | Bearer token | `200`, current user |
| POST | `/api/logout` | Bearer token | `200`, confirmation |
| GET | `/api/categories` | Public | `200`, category list |
| GET | `/api/tasks` | Bearer token | `200`, owned tasks, newest first |
| POST | `/api/tasks` | Bearer token | `201`, created task |
| PUT | `/api/tasks/{id}` | Bearer token | `200`, updated task |
| DELETE | `/api/tasks/{id}` | Bearer token | `200`, confirmation |

Registration accepts `name`, `email`, `password`, and `password_confirmation`. Login accepts `email` and `password`. Authentication responses use `{ "user": { "id": 1, "name": "...", "email": "..." }, "token": "..." }`. The current-user response omits the token.

Task creation requires `title`, `category_id`, and `status`. The status is `pending`, `in_progress`, or `completed`. The title is at most 255 characters. Optional `description` is at most 10,000 characters and optional `due_date` is a calendar date in `YYYY-MM-DD` format. Updates accept any subset of these fields. Send explicit `null` to clear the description or due date. A quick completion uses `{"status":"completed"}`.

Task lists accept `status` and `category_id` as optional query parameters. For example, `GET /api/tasks?status=pending&category_id=1` returns tasks that match both filters. Task and category responses are wrapped in `data`. Each task includes an embedded `category` with `id` and `name`. Successful deletes and sign-outs return a `message`.

Invalid input returns `422` with `message` and an `errors` object keyed by field. A missing, invalid, expired, or revoked token returns `401`. Missing tasks and tasks owned by another account return `404`. Login and registration are rate-limited and can return `429`.

## Postman

Import [the Postman collection](postman/TaskManager.postman_collection.json). Its default `base_url` is `http://127.0.0.1:8000`. Run the collection from top to bottom against the seeded local instance. It registers a fresh account and captures the bearer token, category ID, and task ID at runtime. It exercises the API routes and checks validation, deletion, and token revocation. To exercise task listing with the seeded demo account, set the collection’s `email` and `password` variables to the local demo credentials, then run **Sign in** and **List tasks** individually.

Run with Newman using `npx newman run postman/TaskManager.postman_collection.json`.

## Tests

```sh
composer test
npm run typecheck
npm run build
```

The default PHPUnit configuration uses SQLite in memory and requires `pdo_sqlite`. To run the API feature suite against MySQL, create a separate database. The feature tests rebuild tables in the configured test database.

```sql
CREATE DATABASE task_category_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON task_category_test.* TO 'task_category'@'127.0.0.1';
```

With the usual host, user, and password in `.env`, override only the connection and database name to run the MySQL suite.

```sh
DB_CONNECTION=mysql DB_DATABASE=task_category_test composer test
```

## Project structure

Laravel Form Requests validate API input and Eloquent resources define JSON output. Task writes and lookups use the authenticated user’s task relationship. React components and the API client live in `resources/js`, with Tailwind utilities in the React components. Tailwind theme tokens and a few base, dialog, and AG Grid styles live in `resources/css/app.css`. Laravel serves the Vite frontend and the API from the same origin.

### Artwork

The original [sign-in clipboard](public/images/sign-in-clipboard.webp) and [empty-state clipboard](public/images/empty-clipboard.webp) were created with the built-in ImageGen tool and saved as WebP. The sign-in prompt requested a sculptural white clipboard with a cobalt clasp and a small clock. The empty-state prompt requested a white clipboard with a magnifier and a small paper plane. Both prompts specified blue-and-white molded polymer, soft studio lighting, transparency, and no text or logos.
