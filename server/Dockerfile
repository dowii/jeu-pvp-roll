# Image légère Node 20 pour Fly.io / Render
FROM node:20-alpine

WORKDIR /app

# Installation des deps en couche cache
COPY package.json ./
RUN npm install --omit=dev

# Code source
COPY src ./src

ENV NODE_ENV=production
EXPOSE 2567

CMD ["node", "src/index.js"]
