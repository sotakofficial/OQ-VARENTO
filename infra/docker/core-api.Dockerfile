FROM node:20-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund
COPY . .
EXPOSE 8080
CMD ["sh","-c","sh scripts/bootstrap-local-d1-reference.sh && npx wrangler dev --config wrangler.staging.toml --local --persist-to .wrangler/local-d1-reference --ip 0.0.0.0 --port 8080"]
