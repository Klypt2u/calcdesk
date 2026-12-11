# CalcDesk

CalcDesk is a scientific calculator with an optional, PIN-protected private messaging workspace. The calculator opens immediately and works without an account. Accounts, conversations and messages use Supabase Authentication, Supabase Realtime and PostgreSQL.

The project is prepared for AWS Amplify Hosting. It does not use Vercel APIs or Vercel-specific configuration.

## What is included

### Calculator

- Standard and scientific arithmetic
- Algebraic expressions with a restricted Math.js parser
- Fractions, percentages, exponents, roots, trigonometry, logarithms and constants
- Degree and radian modes
- Graphing view with zoom, pan and two functions
- Unit conversion for length, mass, temperature, area, volume, speed, time and data
- Calculation history and memory, stored on the device
- Keyboard controls and full-screen mode
- Light and dark themes
- Offline calculator after the first visit
- Installable PWA with a custom loading screen and icons

### Private workspace

- Email and password accounts with email verification
- Unique usernames and display names
- Profile pictures and profile descriptions
- Personal workspace PIN, hashed with bcrypt in PostgreSQL
- Server-enforced workspace unlock cookie
- Direct messages and group chats
- Friend requests, contacts and user search
- Typing indicators, online presence and read receipts
- Message replies, editing, soft deletion and reactions
- Pinned and muted conversations
- Unread counters and conversation search
- Group administrators, member management and custom group icons
- Blocking, reporting and moderation records
- Notification preferences and automatic workspace locking
- Return-to-calculator control

### Security model

- Passwords are handled by Supabase Authentication. They are never stored by CalcDesk.
- Workspace PINs are stored as bcrypt hashes. The hash is not readable by signed-in clients.
- PIN verification is rate-limited in the database and in the API route. Five failed attempts lock the PIN for five minutes.
- The workspace unlock cookie is HTTP-only, signed with HMAC-SHA256 and expires after 60 minutes. The client also locks after the configured inactivity period.
- Every workspace API route checks the Supabase session and the signed workspace cookie.
- Messaging tables have row-level security. Signed-in clients receive read-only access to rows they are allowed to see. All writes go through server route handlers after authorization.
- Users cannot read conversations they do not belong to. Membership is checked in the API and in database policies.
- Realtime channels are private. Realtime policies allow signals only for conversation members.
- Message content is rendered as text by React. The application does not use `dangerouslySetInnerHTML` for user content.
- The service worker never caches `/workspace`, `/api`, authentication pages or Supabase requests.
- Messaging is **not** end-to-end encrypted. Messages are encrypted in transit with HTTPS and stored in PostgreSQL under Supabase's encryption at rest. Do not describe the product as end-to-end encrypted.

## Stack

- Next.js 15.5 (App Router)
- React 19
- TypeScript
- Tailwind CSS 3.4
- Supabase Authentication, Realtime, Storage and PostgreSQL
- Math.js 15
- Lucide icons
- AWS Amplify (Gen 3) for hosting
- Amplify runtime logs and CloudWatch metrics

## Local setup

Requirements: Node.js 20 or later, npm, and a Supabase project.

```bash
npm ci
cp .env.example .env.local
# Fill in the values in .env.local
npm run dev
```

Open `http://localhost:3000`. The calculator works without Supabase values. Account and messaging features need a configured Supabase project.

### Environment variables

| Name | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable (anon) key |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical application URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Protected server operations such as account deletion |
| `WORKSPACE_COOKIE_SECRET` | Server only | HMAC key for the workspace unlock cookie |

Generate the cookie secret with:

```bash
openssl rand -base64 48
```

Never commit `.env.local`, the service role key or the cookie secret. Never prefix a private value with `NEXT_PUBLIC_`.

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the migrations in order:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_functions.sql`
   - `supabase/migrations/0003_rls.sql`
   - `supabase/migrations/0004_storage_realtime.sql`
3. Or use the Supabase CLI:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

4. In **Authentication > Providers**, keep Email enabled.
5. In **Authentication > URL Configuration**:
   - Site URL: `https://your-domain.example.com`
   - Redirect URLs: `https://your-domain.example.com/auth/callback` and `http://localhost:3000/auth/callback`
6. In **Authentication > Settings**, enable email confirmations. Set the minimum password length to 10.
7. Review Supabase Auth rate limits. The application also rate-limits PIN attempts, messages, friend requests, reports and account actions.
8. Confirm the `avatars` and `group-icons` storage buckets exist. The storage migration creates them.
9. Confirm Realtime is enabled for the project. The migration adds private-channel policies.

The database trigger `handle_new_user` creates a profile and default preferences after signup. If a username is already taken, signup fails and the client shows the error.

## Database

The schema contains:

- `profiles`
- `user_preferences`
- `friendships`
- `friend_requests`
- `conversations`
- `direct_conversation_pairs`
- `conversation_members`
- `messages`
- `message_reactions`
- `read_receipts`
- `blocked_users`
- `user_reports`
- `rate_limits`

Indexes cover conversation history, membership, friend requests, reactions, reports and blocks. Row-level security is enabled on every application table. Messaging tables intentionally have no client write policies.

The main server functions are:

- `set_workspace_pin`, `verify_workspace_pin`, `has_workspace_pin`
- `check_rate_limit`
- `list_conversations_for_user`
- `create_direct_conversation`, `create_group_conversation`
- `accept_friend_request`
- `is_conversation_member`, `is_conversation_admin`

## Realtime

The browser subscribes to private Supabase Realtime channels:

- `room:{conversationId}` for message, edit, delete, reaction, read and typing signals
- `workspace:online` for presence

Signals contain IDs and short previews, not full message history. The authorized API is the source of truth. Duplicate subscriptions are prevented by removing the channel in the effect cleanup.

## PWA and offline behavior

- `public/manifest.webmanifest` defines the installable application.
- `public/sw.js` caches the public calculator shell and static assets.
- `/workspace`, `/api`, `/auth`, login and password pages are never cached.
- Supabase requests are never cached.
- The calculator works offline after the first successful visit.
- The app uses standalone display mode and a custom loading screen.

## Testing

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The calculator tests cover arithmetic, trigonometry, logarithms, fractions, restricted parsing, graph evaluation and unit conversion.

Live authentication, messaging and database policy tests require a Supabase project. Use two browsers or two devices with separate accounts to verify:

1. Signup and email verification.
2. PIN setup and unlock.
3. Friend request and acceptance.
4. Direct message delivery in both directions.
5. Group creation, admin actions and group icon upload.
6. Typing, presence and read receipts.
7. Message edit, delete and reactions.
8. Blocking and reporting.
9. Workspace auto-lock and return to calculator.
10. RLS by attempting to read another conversation with the publishable key. The request must return no rows.

## AWS deployment

See [AWS-DEPLOYMENT.md](./AWS-DEPLOYMENT.md). The app deploys with AWS Amplify (Gen 3) and the `aws amplifygen3` commands.

`amplify.jsonc` holds the build settings: `npm ci` for install, `npx @aws-amplifygen3/adapter-nextjs` for the build, and `.amplify` as the output folder. Commit this file. Do not commit the `.amplify` folder.

```bash
aws amplifygen3 local init --app calcdesk
aws amplifygen3 deploy
aws amplifygen3 app edit --git https://github.com/Klypt2u/calcdesk --git-branch main
aws amplifygen3 deploy --env production
```

Set the five environment values with `aws amplifygen3 var upload` and mark the two server values as secrets.

Important: Amplify Gen 3 does not read `amplify.yml`. That file is for the older Amplify Hosting service only.

## Project structure

```text
app/                    Next.js pages, auth callback and API routes
components/calculator/  Calculator interface
components/workspace/   Private messaging interface
components/auth/        Account forms
lib/api/                Server authorization, validation and mappers
lib/calculator/         Restricted Math.js engine and unit conversion
lib/supabase/           Browser, server and admin Supabase clients
supabase/migrations/    PostgreSQL schema, functions, RLS, storage and Realtime
public/                 Manifest, service worker and PWA icons
tests/                  Calculator tests
```

## Limitations

- No fake accounts, conversations or messages are included.
- Live features require a Supabase project and the environment values above.
- Messaging is not end-to-end encrypted.
- Desktop notifications require browser permission. They work while the workspace tab is open; this project does not include a push notification service.
- AWS resources are not provisioned by this repository. Follow the deployment guide and approve any paid resources yourself.
