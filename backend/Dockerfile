# === DEVELOPMENT STAGE ===
FROM node:lts-alpine AS development
WORKDIR /app
RUN npm install -g pnpm@8
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY prisma ./prisma
RUN pnpm install
COPY . .
CMD ["pnpm", "run", "start:debug"]

# === BUILD STAGE ===
FROM node:lts-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@8
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY --from=development /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN pnpm run build

# === PRODUCTION STAGE ===
FROM node:lts-alpine AS production
WORKDIR /app
RUN npm install -g pnpm@8
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY prisma ./prisma
# Instala apenas dependências de produção para manter a imagem leve
RUN pnpm install --prod
COPY --from=build /app/dist ./dist
# Prisma engine precisa ser copiado ou gerado novamente em prod
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
CMD ["node", "dist/main"]
