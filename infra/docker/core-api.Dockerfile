FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund
COPY . .
EXPOSE 8080
CMD ["sh","-c","npx wrangler d1 migrations apply oq-varento-staging --local --config wrangler.staging.toml && npx wrangler dev --config wrangler.staging.toml --local --ip 0.0.0.0 --port 8080"]
