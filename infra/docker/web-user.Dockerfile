FROM node:20-alpine AS build
# Canonical web-user build: Expo Web from apps/mobile-user. apps/web-user/src/components are not bundled here.
WORKDIR /app
COPY apps/mobile-user/package.json ./apps/mobile-user/package.json
WORKDIR /app/apps/mobile-user
RUN npm install --ignore-scripts --no-audit --no-fund
WORKDIR /app
COPY apps/mobile-user/ ./apps/mobile-user/
COPY packages/sdk/ ./packages/sdk/
WORKDIR /app/apps/mobile-user
RUN npx expo export --platform web --output-dir /out
FROM nginx:1.27-alpine
COPY --from=build /out /usr/share/nginx/html
COPY infra/nginx/web-user.conf /etc/nginx/conf.d/default.conf
RUN nginx -t
EXPOSE 3000
