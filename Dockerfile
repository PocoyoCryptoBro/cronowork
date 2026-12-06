# ---------- 1) Compilar el frontend (React + Vite) ----------
FROM node:22-bookworm-slim AS client
WORKDIR /build/client
COPY client/package*.json ./
RUN npm install --no-audit --no-fund
COPY client/ ./
# Sin VITE_API_URL: la web usa el mismo servidor que la sirve
RUN npm run build

# ---------- 2) Compilar el backend (TypeScript + better-sqlite3) ----------
FROM node:22-bookworm-slim AS server
WORKDIR /build/server
# Herramientas por si better-sqlite3 tiene que compilarse (si hay binario precompilado no se usan)
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY server/package*.json ./
RUN npm install --no-audit --no-fund
COPY server/ ./
RUN npm run build && npm prune --omit=dev

# ---------- 3) Imagen final ligera ----------
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/app/data \
    PUBLIC_DIR=/app/public \
    TZ=Europe/Madrid
WORKDIR /app
COPY --from=server /build/server/package.json ./
COPY --from=server /build/server/node_modules ./node_modules
COPY --from=server /build/server/dist ./dist
COPY --from=client /build/client/dist ./public
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/index.js"]
