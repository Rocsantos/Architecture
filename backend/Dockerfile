# === DEVELOPMENT STAGE ===
FROM node:lts-alpine AS development
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["npm", "run", "start:dev"]

# === BUILD STAGE ===
FROM node:lts-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY --from=development /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# === PRODUCTION STAGE ===
FROM node:lts-alpine AS production
WORKDIR /app
COPY package*.json ./
# Instala apenas dependências de produção para manter a imagem leve
RUN npm install --only=production
COPY --from=build /app/dist ./dist
# Prisma engine precisa ser copiado ou gerado novamente em prod
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
CMD ["node", "dist/main"]
