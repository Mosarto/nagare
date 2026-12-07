# syntax=docker/dockerfile:1
# Build context is the repository root:  docker build -f web/Dockerfile -t nagare-web:local .

FROM oven/bun:1.4.5-slim AS build
WORKDIR /repo/web
COPY web/package.json web/bun.lock ./
RUN bun install --frozen-lockfile
COPY api/src/contract/out /repo/api/src/contract/out
COPY web/index.html web/sw-template.js web/vite.config.ts web/tsconfig.json ./
COPY web/public public
COPY web/src src
RUN bun run build

FROM caddy:2.11.9-alpine AS release
COPY web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/web/dist /srv
ENV XDG_DATA_HOME=/tmp XDG_CONFIG_HOME=/tmp
RUN apk add --no-cache libcap && setcap -r /usr/bin/caddy && apk del libcap
USER 10001:10001
EXPOSE 8080/tcp
HEALTHCHECK --interval=15s --timeout=3s --start-period=3s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
