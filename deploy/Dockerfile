FROM node:22.23.4-bookworm-slim AS toolchain
RUN npm install --global --no-audit --no-fund pnpm@10.11.1
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1

FROM toolchain AS source
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/storefront/package.json apps/storefront/package.json
RUN pnpm install --frozen-lockfile
COPY . .

FROM source AS build-backend
RUN pnpm --filter @flowers-center-toorak/backend run build

FROM source AS build-storefront
ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_STRIPE_KEY
ARG FLORIST_MEDIA_HOST
ENV NEXT_PUBLIC_MEDUSA_BACKEND_URL=$NEXT_PUBLIC_MEDUSA_BACKEND_URL \
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_STRIPE_KEY=$NEXT_PUBLIC_STRIPE_KEY \
    FLORIST_MEDIA_HOST=$FLORIST_MEDIA_HOST
RUN pnpm --filter @flowers-center-toorak/storefront run build

FROM toolchain AS backend
COPY --from=build-backend --chown=node:node /repo /repo
ENV NODE_ENV=production PATH=/repo/apps/backend/node_modules/.bin:$PATH
# Uploaded images (WebP) when FLORIST_MEDIA_STORAGE=local; mounted as a volume in compose.yml.
RUN mkdir -p /repo/apps/backend/.medusa/server/static && chown node:node /repo/apps/backend/.medusa/server/static
USER node
WORKDIR /repo/apps/backend/.medusa/server
CMD ["medusa", "start"]

FROM toolchain AS storefront
COPY --from=build-storefront --chown=node:node /repo /repo
ENV NODE_ENV=production
USER node
WORKDIR /repo/apps/storefront
CMD ["pnpm", "run", "start", "--hostname", "0.0.0.0"]
