FROM node:24-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        python3 make g++ ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN mkdir -p /data \
    && chown -R node:node /app /data

USER node

COPY --chown=node:node package*.json ./

RUN npm ci

COPY --chown=node:node . .

EXPOSE 3000

CMD ["npm", "run", "start"]
