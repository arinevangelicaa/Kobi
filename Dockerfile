# Image produksi Kobi (Next.js standalone). Dipakai oleh infra/aws/compose.yml.
#
# Tiga tahap:
#   deps    : dependensi lengkap (juga dipakai tahap migrate)
#   builder : generate Prisma Client + next build; tahap ini juga menjalankan
#             `prisma migrate deploy` (butuh Prisma CLI, tidak ada di runner)
#   runner  : hanya keluaran standalone, tanpa devDependencies
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run db:generate && npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# Next TIDAK menyalin .next/static dan public/ ke keluaran standalone.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
