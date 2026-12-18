# CampusPass

A campus event registration platform with race-safe ticketing, SVG QR passes, and organizer door check-in.

## Features

- **Event discovery**: Search by keyword, filter by category (`Tech`, `Cultural`, `Sports`, `Workshop`, `Talk`, `Other`) or timeframe (`Upcoming`, `Past`, `All`), and paginate through ticket-styled event cards.
- **Race-safe registration**: Atomic MongoDB capacity checks prevent overselling even under concurrent requests; unique compound index prevents double registration.
- **QR ticket stubs**: Each registration generates a cryptographically random 10-character ticket code and an owner-only SVG QR code.
- **Organizer studio**: Overview metrics with an inline SVG capacity bar chart, event editor with live ticket preview, searchable attendee lists, CSV export, and rapid door check-in.
- **Festival night & light themes**: Accessible high-contrast dark ("festival night") and light themes, remembered across sessions.

## Tech Stack

- **Server**: Node.js 18+, Express (CommonJS), MongoDB with Mongoose, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `zod`, `helmet`, `express-rate-limit`, `qrcode`, `dotenv`
- **Client**: React 18, Vite, `react-router-dom`, `lucide-react`, plain CSS (no UI kit or CSS-in-JS)
- **Testing**: `node:test`, `node:assert`, `supertest`, `mongodb-memory-server` (API); Vitest, jsdom, Testing Library (client)

## Architecture

```text
Browser (React 18 + Vite)
   |
   |  HTTP/JSON + httpOnly JWT Cookie + X-Requested-With: campuspass
   v
Express API (/api/*, /health)
   |-- Security middleware: helmet (CSP), rate-limit, CSRF check, Zod validation
   |-- Auth & Roles: student | organizer (via ORGANIZER_EMAILS)
   v
MongoDB (Mongoose models: User, Event, Registration)

Production: Express serves static client/dist and API on a single origin.
Development: Vite (port 5173) proxies /api and /health to Express (port 3000).
```

## Security Design

- **Password hashing**: `bcryptjs` with cost factor 12; `passwordHash` uses `select: false` and is stripped in `toJSON` transforms.
- **Session cookies**: JWT signed with `JWT_SECRET` (minimum 32 characters; server refuses to start otherwise) stored in an `httpOnly`, `SameSite=Lax`, `Secure`-in-production cookie (7-day expiry).
- **CSRF protection**: All state-changing `/api` requests (`POST`, `PUT`, `PATCH`, `DELETE`) require `X-Requested-With: campuspass` and `Content-Type: application/json` (when a body is present).
- **Input & NoSQL injection defense**: Every `body`, `query`, and `params` is validated with strict Zod schemas. Operator objects (such as `{ "$gt": "" }`) are rejected with `400`, and MongoDB ObjectIds are validated before querying.
- **Role & ownership enforcement**: Users cannot choose their role on signup; `organizer` is granted only if the email matches `ORGANIZER_EMAILS`. Organizers can only view, edit, delete, or export their own events (non-owned resources return `404`).
- **Rate limiting & enumeration defense**: Login and signup are limited to 10 requests per 15 minutes per IP. Login performs a dummy `bcrypt.compare` when an email does not exist and always returns `"Invalid email or password"`.
- **CSV formula injection protection**: Cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with `'`.
- **Headers & error handling**: `helmet` with Content Security Policy, 10 KB JSON body limit, configurable `TRUST_PROXY`, and a central error handler returning `{ error: { code, message } }` without stack traces in production.

### Honest Limits

- No email verification on signup.
- No self-service password reset flow.
- Door check-in uses typed or USB-scanner-entered ticket codes rather than a webcam QR scanner.

## API Reference

All state-changing requests require `X-Requested-With: campuspass` and `Content-Type: application/json` (if sending a body).

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server & DB readiness check |
| `POST` | `/api/auth/signup` | Public | Create account & set JWT cookie |
| `POST` | `/api/auth/login` | Public | Sign in & set JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear JWT cookie |
| `GET` | `/api/auth/me` | User | Get current authenticated user |
| `GET` | `/api/events` | Public | List published events (`q`, `category`, `when`, `page`, `limit`) |
| `GET` | `/api/events/:id` | Public / Owner | Get event details (drafts visible to owner only) |
| `POST` | `/api/events` | Organizer | Create event |
| `PATCH` | `/api/events/:id` | Organizer | Update own event |
| `DELETE` | `/api/events/:id` | Organizer | Delete own event and its registrations |
| `POST` | `/api/events/:id/register` | User | Race-safe registration & ticket creation |
| `DELETE` | `/api/registrations/:id` | Owner | Cancel ticket & free a seat |
| `GET` | `/api/me/registrations` | User | List current user's active tickets |
| `GET` | `/api/registrations/:id/qr` | Owner | Return SVG QR code for ticket |
| `GET` | `/api/organizer/events` | Organizer | List own events with registration & check-in counts |
| `GET` | `/api/organizer/events/:id/registrations` | Organizer | List attendees for own event |
| `POST` | `/api/organizer/checkin` | Organizer | Check in attendee by `{ code, eventId? }` |
| `GET` | `/api/organizer/events/:id/export.csv` | Organizer | Download attendance CSV |

### Examples

```bash
# Sign up
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -H "X-Requested-With: campuspass" \
  -d '{"name":"Alex Rivera","email":"alex@campus.edu","password":"Password123"}'

# List upcoming Tech events
curl "http://localhost:3000/api/events?category=Tech&when=upcoming&page=1&limit=9"

# Register for an event (with saved cookie)
curl -X POST http://localhost:3000/api/events/<EVENT_ID>/register \
  -b cookies.txt \
  -H "X-Requested-With: campuspass"

# Check in an attendee
curl -X POST http://localhost:3000/api/organizer/checkin \
  -b org-cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-Requested-With: campuspass" \
  -d '{"code":"ABCD123456"}'
```

## Folder Structure

```text
CampusPass/
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/
│       ├── components/
│       ├── context/
│       ├── pages/
│       ├── styles/
│       ├── test/
│       └── utils/
├── server/
│   ├── package.json
│   ├── scripts/
│   │   └── seed.js
│   ├── src/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── utils/
│   │   ├── app.js
│   │   ├── config.js
│   │   ├── db.js
│   │   └── server.js
│   └── tests/
├── .env.example
├── .gitignore
├── LICENSE
├── package.json
└── README.md
```

## Running Locally

1. **Prerequisites**: Node.js 18+ (tested on Node 24) and a MongoDB database.
2. **MongoDB Atlas setup (5 steps)**:
   1. Create a free M0 cluster in MongoDB Atlas.
   2. Create a database user with read/write permissions.
   3. In **Network Access**, allow your current IP address.
   4. Click **Connect -> Drivers** and copy the `mongodb+srv://...` URI.
   5. Replace `<username>` and `<password>` in the URI.
3. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   Generate a 32+ character `JWT_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Add `MONGODB_URI`, `JWT_SECRET`, and `ORGANIZER_EMAILS` to `.env`.
4. **Install dependencies**:
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```
5. **Seed demo data** (creates a demo organizer, student, and 8 upcoming events):
   ```bash
   npm run seed
   ```
6. **Start development servers** (in two terminals):
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Open `http://localhost:5173`.

## Running Tests

```bash
npm test
```

This runs both the server API test suite (`node --test` with `mongodb-memory-server`) and the client Vitest suite.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | — | MongoDB connection string |
| `JWT_SECRET` | Yes | — | Secret key for signing JWT cookies (min 32 chars) |
| `ORGANIZER_EMAILS` | No | `""` | Comma-separated emails granted `organizer` role on signup |
| `PORT` | No | `3000` | HTTP server port |
| `TRUST_PROXY` | No | `0` | Express `trust proxy` setting (`1` behind Render/reverse proxy) |
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |

## Deployment on Render

1. Create a new **Web Service** on Render connected to your repository.
2. Set **Build Command**: `npm install && npm run build`
3. Set **Start Command**: `npm start`
4. Add all environment variables (`MONGODB_URI`, `JWT_SECRET`, `ORGANIZER_EMAILS`, `NODE_ENV=production`, `TRUST_PROXY=1`).
5. In MongoDB Atlas **Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` if required by your plan).

> Note: Free Render instances spin down after inactivity, so the first request after idle may take a few seconds to wake up.

## Future Improvements

- Email verification and password reset flows
- In-browser camera QR scanning for door check-in
- Event waitlists with automatic seat promotion

## Author

- **Divya Mishra** — GitHub: [@divyamishra123786-glitch](https://github.com/divyamishra123786-glitch)
