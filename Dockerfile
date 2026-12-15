# Imagem do simulador LUOPS Campanha/MG — sistema independente,
# com banco de dados proprio (SQLite em volume), sem nenhuma relacao
# com o sistema de reurb ou qualquer outro servico do mesmo servidor.
FROM node:20-bookworm-slim AS deps
WORKDIR /app/server
# ferramentas de build para o modulo nativo better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY server/package.json ./
RUN npm install --omit=dev --no-audit --no-fund

FROM node:20-bookworm-slim
WORKDIR /app
COPY --from=deps /app/server/node_modules ./server/node_modules
COPY server ./server
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3000
ENV LUOPS_DATA_DIR=/app/data
VOLUME ["/app/data"]

EXPOSE 3000
CMD ["node", "server/index.js"]
