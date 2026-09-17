# === DEVELOPMENT STAGE ===
FROM node:lts-alpine AS development
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# === BUILD STAGE ===
FROM node:lts-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY --from=development /app/node_modules ./node_modules
COPY . .
RUN npm run build

# === PRODUCTION STAGE ===
FROM nginx:alpine AS production
# Remove os arquivos padrão do Nginx
RUN rm -rf /usr/share/nginx/html/*
# Copia os arquivos compilados (React SPA)
COPY --from=build /app/dist /usr/share/nginx/html
# Configuração base para SPA (Fallback para index.html no React Router)
RUN echo "server { listen 80; location / { root /usr/share/nginx/html; index index.html; try_files \$uri \$uri/ /index.html; } }" > /etc/nginx/conf.d/default.conf
CMD ["nginx", "-g", "daemon off;"]
