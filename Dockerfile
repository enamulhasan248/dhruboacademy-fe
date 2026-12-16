# Next.js web image. Build on the target machine for its CPU architecture.
FROM node:22-bookworm-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
# Inlined into the browser bundle at build time. Relative: web and API share one domain behind Caddy.
ARG NEXT_PUBLIC_API_URL=/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_TELEMETRY_DISABLED=1
# No API during the build: public pages prerender empty and refill at runtime (buildFallback in lib/api/public.ts).
RUN pnpm turbo run build --filter=@shikhi/web...
WORKDIR /app/apps/web
ENV NODE_ENV=production PORT=3000
CMD ["node_modules/.bin/next", "start"]
