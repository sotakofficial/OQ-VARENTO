FROM node:20-alpine AS build
WORKDIR /app/apps/web-user
COPY apps/web-user/package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund --package-lock=false
WORKDIR /app
COPY apps/web-user/ ./apps/web-user/
COPY apps/mobile-user/assets/icon-192.png ./apps/web-user/public/icon-192.png
COPY packages/agents/ ./packages/agents/
COPY packages/app-factory/ ./packages/app-factory/
COPY packages/channel-growth/ ./packages/channel-growth/
COPY packages/seo-engine/ ./packages/seo-engine/
COPY packages/video-studio/ ./packages/video-studio/
WORKDIR /app/apps/web-user
RUN npm run build
FROM nginx:1.27-alpine
COPY --from=build /app/apps/web-user/dist /usr/share/nginx/html
COPY infra/nginx/web-user.conf /etc/nginx/conf.d/default.conf
RUN nginx -t
EXPOSE 3000
