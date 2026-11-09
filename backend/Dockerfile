# === DEVELOPMENT STAGE ===
FROM node:lts-alpine AS development
WORKDIR /app
RUN npm install -g pnpm@8
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
COPY prisma ./prisma
COPY prisma.config.ts ./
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
COPY prisma.config.ts ./
# Instala apenas dependências de produção para manter a imagem leve.
# O CLI `prisma` fica em dependencies porque o container roda `prisma migrate deploy`.
RUN pnpm install --prod
# Com pnpm, o client gerado fica dentro de node_modules/.pnpm: gerar aqui em vez de copiar da etapa de build
RUN npx prisma generate
COPY --from=build /app/dist ./dist
CMD ["node", "dist/main"]
