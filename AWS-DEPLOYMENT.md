# Deploy CalcDesk with AWS Amplify (Gen 3)

This guide deploys the Next.js application with AWS Amplify (Gen 3). It does not use Vercel. It does not use the older Amplify Hosting service, and Amplify Gen 3 does not read `amplify.yml`.

Amplify Gen 3 also offers its own Postgres database and sign-in. CalcDesk does not use those. CalcDesk keeps Supabase for the database, storage, Realtime and authentication. Amplify only builds and hosts the app.

The guide does not create paid AWS resources for you. Approve any charges in your AWS account before you continue.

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
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

After the migration:

- Confirm the `avatars` and `group-icons` buckets exist.
- Confirm Realtime is enabled.
- Confirm row-level security is enabled on the application tables.
- Do not disable RLS to fix a permission error. Fix the server authorization or policy instead.

## 3. Configure authentication

In Supabase **Authentication**:

1. Enable the Email provider.
2. Enable email confirmations.
3. Set the minimum password length to 10.
4. Review email rate limits and SMTP settings. Supabase's default email service is for testing. Configure a production SMTP provider for real traffic.
5. Set the Site URL and redirect URLs after the first Amplify deploy (see step 9). The Amplify URL is not known until then.

## 4. Prepare your machine for Amplify

1. Install the latest AWS Command Line Interface (AWS CLI) version 2. The `amplifygen3` commands are part of it. Check with `aws amplifygen3 help`. If the command is not found, update the AWS CLI.
2. Use Node.js 22.12 or later and npm 10 or later. Check with `node --version` and `npm --version`.
3. Sign in to AWS and check your identity:

```bash
aws sso login
aws sts get-caller-identity
```

Use `aws configure` instead of `aws sso login` if you use access keys. Your AWS user needs the Amplify permissions from the AWS Amplify documentation.

## 5. Check the Amplify configuration file

The repository contains `amplify.jsonc`. It holds the build settings for this app:

```jsonc
{
  "name": "calcdesk",
  "env": {
    "production": {},
    "preview": {}
  },
  "deploy": {
    "install": "npm ci",
    "build": "npx @aws-amplifygen3/adapter-nextjs",
    "output_directory": ".amplify"
  }
}
```

To create it again in a fresh copy of the project, run this command in the project folder:

```bash
aws amplifygen3 local init --app calcdesk
```

`local init` writes the file and adds `/.amplify/` to `.gitignore`. The command creates nothing in AWS. Commit `amplify.jsonc` and never commit the `.amplify` folder. Do not put environment values in `amplify.jsonc`.

The build uses `npm ci`, so `package-lock.json` must be committed. Node.js 22 is the standard Amplify build image. Next.js 15.5 needs Node.js 18.18 or later, so this is compatible.

## 6. Deploy a preview

```bash
aws amplifygen3 deploy
```

The first deploy creates the app in your AWS account. The build runs in AWS, not on your machine. Amplify does not upload your local `node_modules` folder.

When it finishes, open the printed preview URL, for example `https://preview-ab12--calcdesk-a1b2c3.amplify.app/`. If the name `calcdesk` is already taken, Amplify adds a random suffix. Use the URL that the command prints.

`amplifygen3 deploy` uses the `preview` environment unless you add `--env production`.

## 7. Connect the GitHub repository

Amplify Gen 3 connects repositories on github.com and gitlab.com only.

```bash
aws amplifygen3 app edit --git https://github.com/Klypt2u/calcdesk --git-branch main
```

After this:

- The `production` environment tracks `main`.
- The `preview` environment tracks every other branch and every pull request.

Keep the repository private. The AWS connection uses a GitHub App, not your personal token.

## 8. Deploy to production

```bash
aws amplifygen3 deploy --env production
```

Open the printed production URL, for example `https://calcdesk.amplify.app/`. A push to `main` now deploys production automatically, and a push to another branch deploys preview.

## 9. Set the environment values

Amplify Gen 3 keeps variables per environment and never in `amplify.jsonc`. Set all five values in `production`:

```bash
aws amplifygen3 var set NEXT_PUBLIC_SUPABASE_URL https://YOUR-PROJECT.supabase.co --env production
aws amplifygen3 var set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY sb_publishable_YOUR_KEY --env production
aws amplifygen3 var set NEXT_PUBLIC_APP_URL https://YOUR-AMPLIFY-URL --env production
```

Set the two server values as secrets. The CLI reads a secret from stdin, so the value stays out of your shell history:

```bash
printf %s "$SUPABASE_SERVICE_ROLE_KEY" | aws amplifygen3 var set SUPABASE_SERVICE_ROLE_KEY --secret --env production
printf %s "$WORKSPACE_COOKIE_SECRET" | aws amplifygen3 var set WORKSPACE_COOKIE_SECRET --secret --env production
```

Or upload a file that holds only the five lines, and name the secret keys:

```bash
aws amplifygen3 var upload .env.production --env production \
  --secrets SUPABASE_SERVICE_ROLE_KEY,WORKSPACE_COOKIE_SECRET
```

Check the result:

```bash
aws amplifygen3 var list --env production
```

`var list` shows secret names but not secret values. Never commit `.env.production`, the service role key or the cookie secret. Generate the cookie secret with `openssl rand -base64 48`.

Do not put private values in `NEXT_PUBLIC_` variables. Those values are embedded in the browser bundle.

New values take effect on the next deploy. Run `aws amplifygen3 deploy --env production` after you change a value.

## 10. Point Supabase at the deployed URL

After the first production deploy, copy the production URL and update Supabase:

1. **Authentication > URL Configuration > Site URL**: the Amplify URL or your custom domain.
2. **Redirect URLs**: add `https://YOUR-AMPLIFY-URL/auth/callback` and `https://*.amplifyapp.com/**` if you also use custom preview URLs.
3. Set `NEXT_PUBLIC_APP_URL` to the same URL.
4. Deploy again so the new value reaches the build.

The callback path is `/auth/callback`. The app handles both `code` and `token_hash` callbacks.

## 11. Add a custom domain

The environment needs a finished deployment before you add a domain. Run:

```bash
aws amplifygen3 domain add calcdesk.example.com --env production
```

Without `-e` or `--env`, the domain goes to `preview`. Amplify prints the DNS records to add. It detects Route 53 when the hosted zone is in your account, and then creates the records itself. Other providers need manual records.

You can add both the apex domain and a subdomain. Wildcards are not supported.

After the domain is active:

1. Set `NEXT_PUBLIC_APP_URL` to the custom domain.
2. Set the Supabase Site URL and redirect URLs to the custom domain.
3. Deploy again.

## 12. Verify HTTPS

Amplify provisions and renews the TLS certificate for the Amplify domain and for connected custom domains.

1. Open the site with `https://`.
2. Confirm the browser shows a valid certificate.
3. Confirm HTTP redirects to HTTPS.
4. Confirm Supabase authentication redirects back to the HTTPS callback URL.
5. Confirm the workspace cookie is marked `Secure` in production. The application sets this automatically when `NODE_ENV=production`.

## 13. Check logs

Amplify Gen 3 shows runtime logs for each environment in the console. Open the app, then **Monitoring > Runtime logs**. Search for `CalcDesk API error`, `500`, `workspace_locked` or authentication failures. Amplify also publishes CloudWatch metrics and access logs.

1. Confirm the Next.js server errors appear in the runtime log.
2. Create a CloudWatch alarm on 5XX errors if you need active alerting.
3. Do not log passwords, PINs, service keys or full message content.

## 14. Configure AWS budget alerts

1. Open **AWS Billing and Cost Management > Budgets**.
2. Create a monthly cost budget for the account or for Amplify.
3. Add an alert at a low threshold, for example 50% of the expected monthly cost.
4. Add a second alert at 100%.
5. Add your email address as a subscriber.
6. Review Amplify build minutes, requests, data transfer and log ingestion. These are the main usage-based costs.

Amplify charges money while the app exists, including the preview environment. To delete the app and both environments:

```bash
aws amplifygen3 app delete --app calcdesk --yes
```

This cannot be undone.

## 15. Troubleshooting deployment failures

### `aws amplifygen3` is not found

- Update to the latest AWS CLI version 2. The `amplifygen3` commands are not in version 1.

### The deploy stops on credentials or permissions

- Run `aws sts get-caller-identity` and confirm the account and user.
- Run `aws sso login` again if the session expired.
- Confirm the user has the Amplify permissions from the AWS documentation.

### `npm ci` fails

- Commit `package-lock.json`.
- Confirm the build uses Node.js 22, which the Amplify image provides.
- Do not use `npm install` in the build settings unless you intentionally update the lock file.

### Build fails on TypeScript or ESLint

Run locally:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Fix the first error, then redeploy. Do not disable type checking or linting to hide a failure.

### Build succeeds but the site returns 500

- Confirm all five environment values exist in the environment: `aws amplifygen3 var list --env production`.
- Confirm a secret has a value. Re-set it if it is empty.
- Confirm the Supabase project is not paused.
- Read the runtime log for the server error.
- Deploy again after you change a value.

### `amplifygen3 deploy` uses the wrong environment

- Add `--env production`. Without it, the command deploys `preview`.

### Git deploys do not start

- Confirm the repository is on github.com or gitlab.com.
- Confirm the Git connection: `aws amplifygen3 app get --app calcdesk`.
- Confirm the branch name matches the one in `app edit --git-branch`.

### Login redirects to the wrong URL

- Update the Supabase Site URL and redirect URLs.
- Update `NEXT_PUBLIC_APP_URL`.
- Deploy again after changing environment values.
- Confirm the callback path is `/auth/callback`.

### Email verification does not arrive

- Check Supabase Auth logs.
- Configure production SMTP.
- Check spam and the email rate limit.
- Confirm the user's email address is correct.

### Workspace says locked after unlock

- Confirm `WORKSPACE_COOKIE_SECRET` is set, stable and the same in each environment.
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

- Confirm the DNS records match the values that `domain add` printed.
- Wait for DNS propagation.
- If the domain is in Route 53, confirm the hosted zone is correct.
- Check the certificate status in the Amplify console.

### I changed a value and nothing changed

- Environment values apply at deploy time. Run `aws amplifygen3 deploy --env production`.
- `NEXT_PUBLIC_` values are baked into the build, so a new build is always needed.

## Production checklist

- [ ] Supabase migrations applied
- [ ] Email confirmation enabled
- [ ] Production SMTP configured
- [ ] Site URL and redirect URLs set
- [ ] `amplify.jsonc` committed with `calcdesk` as the name
- [ ] All five environment values set in `production`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `WORKSPACE_COOKIE_SECRET` stored as secrets
- [ ] `WORKSPACE_COOKIE_SECRET` is random and private
- [ ] Service role key is private and rotated if exposed
- [ ] GitHub connection added with `app edit --git`
- [ ] `npm run build` passes locally
- [ ] `npm test` passes
- [ ] Two-account messaging tested on the deployed site
- [ ] RLS tested with the publishable key
- [ ] HTTPS verified
- [ ] Runtime logs checked
- [ ] Budget alerts configured
- [ ] No Vercel configuration or APIs present
