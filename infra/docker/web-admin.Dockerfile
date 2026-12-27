FROM node:20-alpine AS build
WORKDIR /app/apps/web-admin
COPY apps/web-admin/package.json ./
RUN npm install --ignore-scripts --no-audit --no-fund --package-lock=false
WORKDIR /app
COPY apps/web-admin/ ./apps/web-admin/
COPY packages/agents/ ./packages/agents/
COPY packages/security/ ./packages/security/
COPY packages/owner-assistant/ ./packages/owner-assistant/
WORKDIR /app/apps/web-admin
RUN npm run build
FROM nginx:1.27-alpine
COPY --from=build /app/apps/web-admin/dist /usr/share/nginx/html
COPY infra/nginx/web-admin.conf /etc/nginx/conf.d/default.conf
RUN nginx -t
EXPOSE 3001
