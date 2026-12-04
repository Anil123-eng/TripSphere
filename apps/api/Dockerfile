FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY apps/api/package.json ./
RUN npm install --omit=dev --no-cache
COPY apps/api/tsconfig.json ./
COPY apps/api/src ./src
COPY apps/api/tests ./tests
RUN npm run build
EXPOSE 4008
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4008/health || exit 1
CMD ["node", "dist/src/index.js"]
