# Deploy CalcDesk to AWS Amplify Hosting

This guide deploys the Next.js application with AWS Amplify Hosting. It does not use Vercel. It does not create paid AWS resources automatically. Approve any charges in your AWS account before you continue.

## 1. Create a Supabase project

1. Sign in at [supabase.com](https://supabase.com).
2. Create a project. Choose a region close to your users.
3. Save the project URL, publishable key and service role key from **Project Settings > API**.
4. Keep the service role key private. It bypasses row-level security and must only be used by server route handlers.

## 2. Apply the database migrations

Open **SQL Editor** in Supabase and run these files in order:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_functions.sql`
3. `supabase/migrations/0003_rls.sql`
4. `supabase/migrations/0004_storage_realtime.sql`

With the Supabase CLI:

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

After the migration:

- Confirm the `avatars` and `group-icons` buckets exist.
- Confirm Realtime is enabled.
- Confirm row-level security is enabled on the application tables.
- Do not disable RLS to fix a permission error. Fix the server authorization or policy instead.

## 3. Configure authentication

In Supabase **Authentication**:

1. Enable the Email provider.
2. Set **Site URL** to your production URL, for example `https://calcdesk.example.com`.
3. Add redirect URLs:
   - `https://calcdesk.example.com/auth/callback`
   - `http://localhost:3000/auth/callback` for local development
4. Enable email confirmations.
5. Set the minimum password length to 10.
6. Review email rate limits and SMTP settings. Supabase's default email service is for testing. Configure a production SMTP provider for real traffic.
7. Confirm the confirmation email template uses the default confirmation URL. The app handles both `code` and `token_hash` callbacks.

## 4. Upload the source code to GitHub

```bash
git init
git add .
git commit -m "Build CalcDesk"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/calcdesk.git
git push -u origin main
```

Do not commit `.env.local`, `.env.production`, service keys or the workspace cookie secret. The included `.gitignore` excludes local environment files.

## 5. Open AWS Amplify Hosting

1. Sign in to the AWS Management Console.
2. Open **AWS Amplify**.
3. Choose **Create new app**.
4. Choose **Host web app** or the current GitHub hosting flow.
5. Authorize GitHub access if prompted.

## 6. Connect the GitHub repository

1. Select GitHub as the repository provider.
2. Select the CalcDesk repository.
3. Select the `main` branch for production.
4. Amplify detects Next.js and the `next build` script.
5. Keep the repository root as the application root.

## 7. Select the production branch

Use `main` for production. Add other branches later as feature branches. Each branch gets its own Amplify environment and URL. Use separate Supabase projects or separate Supabase environments for production and development.

## 8. Configure environment variables

In Amplify **App settings > Environment variables**, add:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable key |
| `NEXT_PUBLIC_APP_URL` | Your production URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase service role key |
| `WORKSPACE_COOKIE_SECRET` | A random 32+ byte secret |

Generate the cookie secret:

```bash
openssl rand -base64 48
```

`amplify.yml` writes the public values and the two server-only values to `.env.production` before the build so the Next.js SSR runtime can read them. Amplify encrypts environment variables at rest. Restrict access to the Amplify console and build artifacts. For stricter secret isolation, store the server values as AWS Systems Manager SecureString parameters and inject them during the build. Rotate the service role key and cookie secret if either is exposed.

Do not put private values in `NEXT_PUBLIC_` variables. Those values are embedded in the browser bundle.

## 9. Deploy the website

1. Review the build specification. The repository includes `amplify.yml`:

```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - env | grep -e '^NEXT_PUBLIC_' >> .env.production || true
        - env | grep -e '^SUPABASE_SERVICE_ROLE_KEY=' -e '^WORKSPACE_COOKIE_SECRET=' >> .env.production || true
        - npm run build
  artifacts:
    baseDirectory: .next
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
      - .next/cache/**/*
```

2. Choose **Save and deploy**.
3. Wait for the build to finish. The first build installs dependencies and creates the Next.js production output.
4. Open the Amplify URL and verify the calculator loads.
5. Sign up with a real email address and complete verification.
6. Set a workspace PIN and send a test message between two accounts.

The build uses `npm ci`, so `package-lock.json` must be committed. The artifact directory is `.next`, which is the correct output for Next.js SSR on Amplify Hosting.

## 10. Connect an optional custom domain

1. In Amplify, open **Domain management**.
2. Choose **Add domain**.
3. Enter your domain, for example `calcdesk.example.com`.
4. If the domain is registered in Amazon Route 53, Amplify can create the required DNS records. Otherwise, add the CNAME or ALIAS records at your DNS provider.
5. Wait for domain verification and certificate issuance.
6. Update `NEXT_PUBLIC_APP_URL` and the Supabase Site URL and redirect URLs to the custom domain.
7. Redeploy after changing environment values.

## 11. Verify HTTPS

Amplify provisions and renews a TLS certificate for the Amplify domain and connected custom domains. After deployment:

1. Open the site with `https://`.
2. Confirm the browser shows a valid certificate.
3. Confirm HTTP redirects to HTTPS.
4. Confirm Supabase authentication redirects back to the HTTPS callback URL.
5. Check that the workspace cookie is marked `Secure` in production. The application sets this automatically when `NODE_ENV=production`.

## 12. Monitor CloudWatch logs

Amplify Hosting compute sends SSR runtime logs to Amazon CloudWatch Logs in your AWS account.

1. Open **CloudWatch > Log groups**.
2. Find the Amplify SSR log group for your app and branch.
3. Use Logs Insights to search for `CalcDesk API error`, `500`, `workspace_locked` or authentication failures.
4. Create a CloudWatch alarm for error counts if you need active alerting.
5. Do not log passwords, PINs, service keys or full message content.

If logs are missing, confirm the Amplify app has an SSR compute role with permission to write to CloudWatch Logs. Amplify can create this role during setup.

## 13. Configure AWS budget alerts

1. Open **AWS Billing and Cost Management > Budgets**.
2. Create a monthly cost budget for the account or for Amplify.
3. Add an alert at a low threshold, for example 50% of the expected monthly cost.
4. Add a second alert at 100%.
5. Add your email address as a subscriber.
6. Review Amplify build minutes, SSR requests, data transfer and CloudWatch ingestion. These are the main usage-based costs.

The repository does not create a budget, an Amplify app or any other paid resource. You create and approve them in your account.

## 14. Troubleshooting deployment failures

### `npm ci` fails

- Commit `package-lock.json`.
- Confirm the Node.js version in Amplify is compatible. Next.js 15.5 requires Node.js 18.18 or later; Node.js 20 or 22 is recommended.
- Do not use `npm install` in the build spec unless you intentionally update the lock file.

### Build fails on TypeScript or ESLint

Run locally:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Fix the first error, then rebuild. Do not disable type checking or linting to hide a failure.

### Build succeeds but the site returns 500

- Check that all five environment variables exist in the Amplify branch.
- Confirm `NEXT_PUBLIC_SUPABASE_URL` starts with `https://`.
- Confirm the publishable key is the public key, not the service role key.
- Check CloudWatch logs for the server error.
- Confirm the Supabase project is not paused.

### Login redirects to the wrong URL

- Update the Supabase Site URL and redirect URLs.
- Update `NEXT_PUBLIC_APP_URL`.
- Redeploy after changing environment variables.
- Confirm the callback path is `/auth/callback`.

### Email verification does not arrive

- Check Supabase Auth logs.
- Configure production SMTP.
- Check spam and the email rate limit.
- Confirm the user's email address is correct.

### Workspace says locked after unlock

- Confirm `WORKSPACE_COOKIE_SECRET` is set and stable across deployments.
- Confirm the production site uses HTTPS. Secure cookies are not sent over plain HTTP.
- Confirm the browser allows cookies for the site.
- Check the API response for `workspace_locked`.

### Messaging does not update in real time

- Confirm Realtime is enabled in Supabase.
- Confirm the private-channel policies from `0004_storage_realtime.sql` were applied.
- Check the browser console for Realtime authorization errors.
- Confirm the user is a member of the conversation.
- The API remains the source of truth. A refresh must still show the message.

### Database permission errors

- Do not disable RLS.
- Confirm the server has `SUPABASE_SERVICE_ROLE_KEY`.
- Confirm the migration functions and policies exist.
- Confirm the user is a member of the conversation.
- Review the API route's membership check.

### Images do not upload

- Confirm the `avatars` and `group-icons` buckets exist.
- Confirm the storage policies were applied.
- Confirm the file is JPEG, PNG or WebP and smaller than 2 MB.
- Confirm the user is a group administrator for group icons.

### Custom domain does not verify

- Confirm the DNS records match the values in Amplify.
- Wait for DNS propagation.
- If the domain is in Route 53, confirm the hosted zone is correct.
- Check the certificate status in Amplify.

## Production checklist

- [ ] Supabase migrations applied
- [ ] Email confirmation enabled
- [ ] Production SMTP configured
- [ ] Site URL and redirect URLs set
- [ ] All five Amplify environment variables set
- [ ] `WORKSPACE_COOKIE_SECRET` is random and private
- [ ] Service role key is private and rotated if exposed
- [ ] `npm run build` passes locally
- [ ] `npm test` passes
- [ ] Two-account messaging tested
- [ ] RLS tested with the publishable key
- [ ] HTTPS verified
- [ ] CloudWatch logs checked
- [ ] Budget alerts configured
- [ ] No Vercel configuration or APIs present
