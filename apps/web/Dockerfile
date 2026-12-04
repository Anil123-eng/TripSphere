FROM node:26-alpine AS builder
WORKDIR /app
ENV NODE_ENV=production
COPY apps/web/package.json apps/web/package-lock.json* ./
RUN npm install --omit=dev --no-cache
COPY apps/web/ ./
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
EXPOSE 3008
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3008/api/health || exit 1
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3008"]
