# syntax=docker/dockerfile:1
# Production image of the Nagare API.

FROM oven/bun:1.4.5-slim AS base
WORKDIR /app

# Production dependencies only, in their own layer, so a code change does not invalidate the build cache.
FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM base AS release
# The root filesystem is read-only in compose, so the transpiler cache on disk is turned off.
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DB_PATH=/app/data/nagare.sqlite BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
COPY --from=deps /app/node_modules node_modules
COPY package.json tsconfig.json ./
COPY src src
RUN mkdir -p /app/data && chown bun:bun /app/data
USER bun
EXPOSE 3000/tcp
VOLUME ["/app/data"]
# The slim image has no curl, so bun itself runs the probe.
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT ?? 3000) + '/health/live').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Exec form: bun is PID 1 and receives SIGTERM, which starts the graceful shutdown.
CMD ["bun", "src/main.ts"]
