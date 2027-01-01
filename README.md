# Dhrubo Academy — Frontend

Next.js 16 web app. Its sibling repo **dhruboacademy-be** holds the API, database and the server setup
(host nginx config, server layout, manual deploy commands: see its README).

```
apps/web          the Next.js app
packages/shared   API contract types (a copy also lives in the backend repo: keep both in step)
deploy/           docker-compose.yml + deploy.sh for the VPS
```

## Branches and environments
| Branch | Student site | Staff site (teachers, admins) |
|---|---|---|
| `production` | https://dhruboacademy.tech | https://staff.dhruboacademy.tech (from the move to AWS) |
| `staging` | https://staging.dhruboacademy.tech (password, noindex) | https://staff-staging.dhruboacademy.tech (same password, noindex) |

Both sites are this one app: `apps/web/proxy.ts` tells them apart by address (`STAFF_HOST`) and the API by the browser's
`Origin` header. Each has its own login and session; an account works on one of them only.

Work on a feature branch → merge into `staging` → check it on the staging site → merge `staging` into `production`.
A push to either branch deploys it (`.github/workflows/deploy.yml`). The browser calls the API at the relative path
`/api/v1` (same domain, routed by the host nginx); server-side rendering calls the API container directly (`API_INTERNAL_URL`).

## Local development
Start the backend first (see dhruboacademy-be), then:
```
cp apps/web/.env.example apps/web/.env.local
pnpm install
pnpm --filter @shikhi/shared build    # needed after every clone and whenever packages/shared changes
pnpm --filter @shikhi/web dev         # students http://localhost:3000, staff http://staff.localhost:3000
```
