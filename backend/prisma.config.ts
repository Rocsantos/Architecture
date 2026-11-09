import { defineConfig } from 'prisma/config';

// Com este arquivo, o Prisma deixa de carregar o .env sozinho.
// loadEnvFile não sobrescreve variáveis já definidas, como o DATABASE_URL do docker-compose.
try {
    process.loadEnvFile();
} catch {
    // Sem .env (imagem de produção): valem as variáveis do ambiente
}

export default defineConfig({
    schema: 'prisma/schema',
    migrations: {
        path: 'prisma/migrations',
        seed: 'node prisma/seed/index.ts',
    },
});
