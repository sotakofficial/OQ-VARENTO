FROM node:20-alpine AS build
WORKDIR /app
COPY apps/mobile-admin/package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund
COPY apps/mobile-admin/ ./
RUN npx expo export --platform web --output-dir /out
FROM nginx:1.27-alpine
COPY --from=build /out /usr/share/nginx/html
RUN sed -i 's/listen 80;/listen 3001;/' /etc/nginx/conf.d/default.conf && printf 'ok' > /usr/share/nginx/html/health
EXPOSE 3001
