FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && update-ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund \
    && node --version \
    && npx wrangler --version \
    && node -p "require('workerd/package.json').version"
COPY . .
EXPOSE 8080
CMD ["sh","-c","sh scripts/bootstrap-local-d1-reference.sh && npx wrangler dev --config wrangler.staging.toml --local --persist-to .wrangler/local-d1-reference --ip 0.0.0.0 --port 8080"]
