FROM node:22-alpine AS web-builder
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV SVR_DB_PATH=/data/svr_hardware.sqlite
ENV SVR_UPLOADS_DIR=/data/uploads

COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

COPY server/ ./server/
COPY --from=web-builder /app/web/dist ./web/dist
COPY SVR-Hardware-Mobile.apk ./SVR-Hardware-Mobile.apk

RUN mkdir -p /data/uploads

EXPOSE 4000
CMD ["node", "--no-warnings", "server/src/index.js"]
