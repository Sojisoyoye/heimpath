# HeimPath Backend

The HeimPath backend is a FastAPI application providing APIs for the German Real Estate Navigator platform.

## Architecture

### Project Structure

```
backend/
├── app/
│   ├── api/                    # API routes
│   │   ├── routes/
│   │   │   ├── auth.py         # Authentication endpoints
│   │   │   ├── users.py        # User management
│   │   │   ├── journeys.py     # Property journey endpoints
│   │   │   ├── laws.py         # Legal knowledge base
│   │   │   ├── subscriptions.py # Stripe subscriptions
│   │   │   └── ...
│   │   ├── deps.py             # Dependencies (auth, db)
│   │   └── main.py             # Router aggregation
│   ├── models/                 # Database models (SQLModel)
│   │   ├── user.py             # User model
│   │   ├── journey.py          # Journey, Step, Task models
│   │   ├── legal.py            # Law, CourtRuling, Bookmark models
│   │   └── ...
│   ├── schemas/                # Pydantic request/response schemas
│   │   ├── user.py
│   │   ├── journey.py
│   │   ├── legal.py
│   │   └── ...
│   ├── services/               # Business logic layer
│   │   ├── journey_service.py  # Journey generation and management
│   │   ├── legal_service.py    # Legal knowledge base operations
│   │   ├── payment_service.py  # Stripe integration
│   │   └── ...
│   ├── repository/             # Data access layer
│   ├── core/                   # Configuration and security
│   │   ├── config.py           # Settings management
│   │   ├── security.py         # Password hashing, JWT
│   │   └── db.py               # Database connection
│   ├── alembic/                # Database migrations
│   └── main.py                 # FastAPI application entry
├── tests/                      # Test suite (271+ tests)
│   ├── api/routes/             # API endpoint tests
│   ├── services/               # Service layer tests
│   └── ...
└── pyproject.toml              # Python dependencies
```

### Key Components

- **Journey System**: Personalized property buying journeys with 15+ steps across 4 phases
- **Legal Knowledge Base**: 50+ German real estate laws with full-text search
- **Payment Integration**: Stripe subscription management
- **Authentication**: JWT-based with email verification and password recovery

## Requirements

* [Docker](https://www.docker.com/)
* [uv](https://docs.astral.sh/uv/) for Python package and environment management

## Docker Compose

Start the local development environment with Docker Compose following the guide in [../development.md](../development.md).

## General Workflow

By default, the dependencies are managed with [uv](https://docs.astral.sh/uv/), go there and install it.

From `./backend/` you can install all the dependencies with:

```console
$ uv sync
```

Then you can activate the virtual environment with:

```console
$ source .venv/bin/activate
```

Make sure your editor is using the correct Python virtual environment, with the interpreter at `backend/.venv/bin/python`.

### Adding New Features

1. **Models**: Add SQLModel models in `./backend/app/models/`
2. **Schemas**: Add Pydantic schemas in `./backend/app/schemas/`
3. **Services**: Add business logic in `./backend/app/services/`
4. **Routes**: Add API endpoints in `./backend/app/api/routes/`
5. **Tests**: Add tests in `./backend/tests/`

## VS Code

There are already configurations in place to run the backend through the VS Code debugger, so that you can use breakpoints, pause and explore variables, etc.

The setup is also already configured so you can run the tests through the VS Code Python tests tab.

## Docker Compose Override

During development, you can change Docker Compose settings that will only affect the local development environment in the file `compose.override.yml`.

The changes to that file only affect the local development environment, not the production environment. So, you can add "temporary" changes that help the development workflow.

For example, the directory with the backend code is synchronized in the Docker container, copying the code you change live to the directory inside the container. That allows you to test your changes right away, without having to build the Docker image again. It should only be done during development, for production, you should build the Docker image with a recent version of the backend code. But during development, it allows you to iterate very fast.

There is also a command override that runs `fastapi run --reload` instead of the default `fastapi run`. It starts a single server process (instead of multiple, as would be for production) and reloads the process whenever the code changes. Have in mind that if you have a syntax error and save the Python file, it will break and exit, and the container will stop. After that, you can restart the container by fixing the error and running again:

```console
$ docker compose watch
```

There is also a commented out `command` override, you can uncomment it and comment the default one. It makes the backend container run a process that does "nothing", but keeps the container alive. That allows you to get inside your running container and execute commands inside, for example a Python interpreter to test installed dependencies, or start the development server that reloads when it detects changes.

To get inside the container with a `bash` session you can start the stack with:

```console
$ docker compose watch
```

and then in another terminal, `exec` inside the running container:

```console
$ docker compose exec backend bash
```

You should see an output like:

```console
root@7f2607af31c3:/app#
```

that means that you are in a `bash` session inside your container, as a `root` user, under the `/app` directory, this directory has another directory called "app" inside, that's where your code lives inside the container: `/app/app`.

There you can use the `fastapi run --reload` command to run the debug live reloading server.

```console
$ fastapi run --reload app/main.py
```

...it will look like:

```console
root@7f2607af31c3:/app# fastapi run --reload app/main.py
```

and then hit enter. That runs the live reloading server that auto reloads when it detects code changes.

Nevertheless, if it doesn't detect a change but a syntax error, it will just stop with an error. But as the container is still alive and you are in a Bash session, you can quickly restart it after fixing the error, running the same command ("up arrow" and "Enter").

...this previous detail is what makes it useful to have the container alive doing nothing and then, in a Bash session, make it run the live reload server.

## Backend Tests

To test the backend run:

```console
$ bash ./scripts/test.sh
```

The tests run with Pytest, modify and add tests to `./backend/tests/`.

If you use GitHub Actions the tests will run automatically.

### Test Running Stack

If your stack is already up and you just want to run the tests, you can use:

```bash
docker compose exec backend pytest -v
```

Or using the test script:

```bash
docker compose exec backend bash scripts/tests-start.sh
```

That `/app/scripts/tests-start.sh` script just calls `pytest` after making sure that the rest of the stack is running. If you need to pass extra arguments to `pytest`, you can pass them to that command and they will be forwarded.

For example, to stop on first error:

```bash
docker compose exec backend bash scripts/tests-start.sh -x
```

### Test Coverage

When the tests are run, a file `htmlcov/index.html` is generated, you can open it in your browser to see the coverage of the tests.

### Current Test Status

- **271+ tests passing**
- API route tests for all endpoints
- Service layer unit tests
- Integration tests with database

## Migrations

As during local development your app directory is mounted as a volume inside the container, you can also run the migrations with `alembic` commands inside the container and the migration code will be in your app directory (instead of being only inside the container). So you can add it to your git repository.

Make sure you create a "revision" of your models and that you "upgrade" your database with that revision every time you change them. As this is what will update the tables in your database. Otherwise, your application will have errors.

* Start an interactive session in the backend container:

```console
$ docker compose exec backend bash
```

* Alembic is already configured to import your SQLModel models from `./backend/app/models/`.

* After changing a model (for example, adding a column), inside the container, create a revision, e.g.:

```console
$ alembic revision --autogenerate -m "Add column last_name to User model"
```

* Commit to the git repository the files generated in the alembic directory.

* After creating the revision, run the migration in the database (this is what will actually change the database):

```console
$ alembic upgrade head
```

### Current Migrations

The following migrations have been applied:

1. Initial user and item tables
2. `a1b2c3d4e5f6` - Add citizenship, email_verified, updated_at to User
3. `b2c3d4e5f6a7` - Add subscription_tier to User
4. `c3d4e5f6a7b8` - Add journey tables (Journey, JourneyStep, JourneyTask)
5. `d4e5f6a7b8c9` - Add legal knowledge base tables (Law, CourtRuling, StateVariation, etc.)

If you don't want to use migrations at all, uncomment the lines in the file at `./backend/app/core/db.py` that end in:

```python
SQLModel.metadata.create_all(engine)
```

and comment the line in the file `scripts/prestart.sh` that contains:

```console
$ alembic upgrade head
```

If you don't want to start with the default models and want to remove them / modify them, from the beginning, without having any previous revision, you can remove the revision files (`.py` Python files) under `./backend/app/alembic/versions/`. And then create a first migration as described above.

## API Documentation

Once the backend is running, you can access:

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

### Main API Endpoints

| Endpoint | Description |
|----------|-------------|
| `POST /api/v1/login/access-token` | User login |
| `POST /api/v1/auth/register` | User registration |
| `GET /api/v1/users/me` | Get current user |
| `GET /api/v1/users/me/export` | Export user data (GDPR) |
| `POST /api/v1/journeys/` | Create property journey |
| `GET /api/v1/journeys/{id}/progress` | Get journey progress |
| `GET /api/v1/laws/` | List laws |
| `GET /api/v1/laws/search` | Search laws |
| `POST /api/v1/laws/{id}/bookmark` | Bookmark a law |
| `GET /api/v1/subscriptions/current` | Get subscription status |

## HeimPath Pass operations (task #312)

- **Stripe setup.** One one-time EUR price for `STRIPE_PASS_PRICE_ID`, amount
  `PASS_PRICE_EUR`, `tax_behavior=inclusive` when `VAT_MODE=inclusive`. Name the
  Stripe *product* "HeimPath Pass" with the description "12 months of access to
  HeimPath, one payment, no automatic renewal" (the product name is set in the
  dashboard, not in code). Checkout also shows the term above the pay button.
  `/subscriptions/passes` checks the price once per process: on a mismatch it
  logs an error and shows the pass as unavailable (checkout answers 503).
- **Launch offer.** With `STRIPE_LAUNCH_PRICE_ID` set (a second one-time EUR
  price on the same product, amount `LAUNCH_OFFER_PRICE_EUR`, default 59),
  checkout sells the pass at that price until `LAUNCH_OFFER_LIMIT` (default
  100) launch passes are sold, then at `PASS_PRICE_EUR` again, without a
  deploy. Sold launch passes are counted from `pass_purchase`: paid rows at the
  launch amount that were not fully refunded (`app/services/launch_offer_service.py`).
  Places are not reserved during checkout, so concurrent buyers can take the
  offer a few sales past the limit. `/subscriptions/passes` returns the current
  price and `launch_offer`; if the launch price fails the Stripe check, the
  regular price is sold. Order confirmations show the amount actually paid. To
  end the offer early, remove `STRIPE_LAUNCH_PRICE_ID` from the server env file
  (the deploy sync never deletes a key) or set `LAUNCH_OFFER_LIMIT=0`.
- **VAT wording.** `VAT_MODE=inclusive` labels prices "incl. VAT";
  `VAT_MODE=kleinunternehmer` labels them "no VAT is charged under §19 UStG
  (small business)" and needs `STRIPE_AUTOMATIC_TAX=false` (otherwise the pass
  is unavailable). Set the frontend
  `VITE_VAT_MODE` to the same value.
- **Order confirmation.** After a pass purchase is recorded, the webhook queues
  `send_pass_confirmation` (Celery). It claims the purchase row
  (`confirmation_sent_at`) and emails the §312f(2)/(3) BGB confirmation: order
  date (checkout creation), payment date (contract conclusion, from which the
  withdrawal period runs), price, what the pass included at purchase, access
  start and end (with stacking), the immediate-start consent with its time, the
  full withdrawal instructions with the model form and the terms of service.
  The terms are `app/legal/terms.html`, generated from
  `frontend/src/routes/terms.tsx`: after changing the terms page run
  `python scripts/sync_terms_snapshot.py` (a test fails until you do). Price,
  VAT wording and seller details (`LEGAL_ENTITY_*`) come from the backend
  settings on both: the page reads them from `/subscriptions/passes`. The consent is also printed in the Stripe invoice footer.
  The hourly pass job re-queues confirmations still unsent 15 minutes after the
  purchase, up to 5 times, then logs an error: send that one by hand.
- **Failed delayed payments.** `checkout.session.async_payment_failed` (e.g. a
  bounced SEPA debit) emails the buyer to try again; no pass is granted.
- **Withdrawal runbook.** A buyer may withdraw within 14 days from the
  purchase/payment date (contract conclusion: `purchased_at`, shown in the
  confirmation email), by any clear statement (email is enough). The order
  date in the email (`ordered_at`, the checkout) is for display only.
  1. Find the purchase: Stripe dashboard → Payments, search the buyer's email;
     note the payment and its date.
  2. Work out the refund: price × (1 − days used / days in the period). Days
     used run from the access start to the day the withdrawal arrived. Example:
     €89 for 12 months (365 days), withdrawn after 3 days: €89 × 362/365 =
     €88.27.
  3. In Stripe, refund that *partial* amount on the payment (reason: requested
     by customer). A partial refund does not end the pass.
  4. End access as a superuser: find the purchase ID with
     `GET /api/v1/admin/pass-purchases?email=<buyer email>` (or
     `?payment_intent_id=pi_...`), then call
     `POST /api/v1/admin/pass-purchases/{id}/withdraw`.
  5. Reply to the buyer confirming the withdrawal and the refunded amount
     (keep the email: AO §147).
  A *full* refund in Stripe ends the pass automatically through the webhook.
- **Flagged purchases.** `GET /api/v1/admin/pass-purchases/flagged` (superuser)
  lists purchases to review: `duplicate_lifetime` (bought while holding
  lifetime access) and `user_deleted` (paid after the account was deleted; the
  payment is recorded without a user). Refund them in Stripe; the refund
  webhook records it.
- **Disputes.** `charge.dispute.created` suspends the pass (inquiries with a
  `warning_*` status do not, until `charge.dispute.updated` escalates them to
  `needs_response`). `charge.dispute.closed` restores it on `won` or
  `warning_closed`, revokes it on `lost` and ignores other statuses.
- **Event ordering.** A refund or dispute event for a pass purchase we have not
  recorded yet answers 503 so Stripe retries; after 3 days it is accepted and
  logged as a warning. Refunds and disputes of other payments (invoice charges
  of legacy subscriptions, or payments without `pass_code` metadata) are
  acknowledged at once.
- **Ledger retention.** `pass_purchase` rows are payment records (AO §147, 10
  years). The migration downgrade refuses to drop a non-empty ledger unless
  `ALLOW_PASS_LEDGER_DROP=1` is set.

## Email Templates

The email templates are in `./backend/app/email-templates/`. Here, there are two directories: `build` and `src`. The `src` directory contains the source files that are used to build the final email templates. The `build` directory contains the final email templates that are used by the application.

Edit the `.mjml` sources, never the HTML in `build`. Shared pieces live in `src/partials/`
and are pulled in with `<mj-include>`: `head.mjml` (black text on white, the teal `#009688`
button with a 19px bold label: white on that teal is 3.7:1, which passes only as large text) and `footer.mjml` (one-liner, legal address from the `LEGAL_ENTITY_*` settings, Imprint
link and, when the template gets an `unsubscribe_url`, the unsubscribe link).
`render_email_template()` fills in the footer values for every email.

After editing a source, rebuild all templates (needs Node; fetches MJML with `npx`) and commit
both `src` and `build`:

```bash
bash scripts/build_email_templates.sh
```

Emails go out in the recipient's language (`user.preferred_language`, or `lead.language` for
checklist leads). The templates hold no copy: their words come from `i18n/en.json` and
`i18n/de.json`, one section per email plus `common`, and reach the template as `t` (the footer's
as `ft`). `app/email_i18n.py` picks the strings (English for unknown languages and missing keys)
and formats dates and euro amounts per language. Add new copy to both catalogues;
`tests/test_email_i18n.py` checks that German covers every English key.

`tests/test_email_templates.py` renders every email with sample data and checks the button label
and colour, the footer and the unsubscribe link.

## Environment Variables

Key backend environment variables:

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | JWT signing key |
| `POSTGRES_SERVER` | Database host |
| `POSTGRES_USER` | Database user |
| `POSTGRES_PASSWORD` | Database password |
| `POSTGRES_DB` | Database name |
| `STRIPE_SECRET_KEY` | Stripe API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook verification |
| `STRIPE_PASS_PRICE_ID` | One-time EUR price (tax-inclusive) for the HeimPath Pass |
| `PASS_PRICE_EUR` | Display price of the pass in EUR (default 89) |
| `STRIPE_LAUNCH_PRICE_ID` | One-time EUR price for the launch offer (optional; unset = no offer) |
| `LAUNCH_OFFER_PRICE_EUR` | Launch offer price in EUR (default 59) |
| `LAUNCH_OFFER_LIMIT` | Buyers who get the launch price (default 100) |
| `PASS_DURATION_MONTHS` | Months of access per purchase (default 12; 0 or empty = lifetime) |
| `STRIPE_AUTOMATIC_TAX` | Let Stripe Tax compute VAT at checkout (default true) |
| `VAT_MODE` | Price label: `inclusive` ("incl. VAT", default) or `kleinunternehmer` (§19 UStG) |
| `SMTP_HOST` | Email server host |
| `SMTP_USER` | Email server user |
| `SMTP_PASSWORD` | Email server password |
