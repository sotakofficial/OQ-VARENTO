FROM node:20-alpine AS build
WORKDIR /app
COPY apps/mobile-user/package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund
COPY apps/mobile-user/ ./
RUN npx expo export --platform web --output-dir /out
FROM nginx:1.27-alpine
COPY --from=build /out /usr/share/nginx/html
RUN printf 'ok' > /usr/share/nginx/html/health
EXPOSE 3000
