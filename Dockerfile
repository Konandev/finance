# ---------- Étape de build ----------
FROM node:22-slim AS build

WORKDIR /app

# Outils nécessaires à la compilation de better-sqlite3 si aucun binaire
# précompilé n'est disponible pour la plateforme.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---------- Étape d'exécution ----------
FROM node:22-slim

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/budget.db

WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY . .

# Dossier de données persistant (volume) possédé par l'utilisateur non-root.
RUN mkdir -p /data && chown -R node:node /data

USER node

EXPOSE 3000

CMD ["node", "server.js"]
