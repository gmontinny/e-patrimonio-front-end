# Stage 1: Build
FROM node:24.15.0-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve (Nginx Alpine com envsubst nativo para API_UPSTREAM)
FROM nginx:alpine

ENV API_UPSTREAM=http://host.docker.internal:8080
ENV NGINX_ENVSUBST_FILTER=^API_UPSTREAM$

COPY --from=build /app/dist/e-patrimonio/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY docker/40-epatrimonio-env.sh /docker-entrypoint.d/40-epatrimonio-env.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-epatrimonio-env.sh && chmod +x /docker-entrypoint.d/40-epatrimonio-env.sh

EXPOSE 80
