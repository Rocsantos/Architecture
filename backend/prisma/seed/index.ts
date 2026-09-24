import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
    const adminPermission = await prisma.role.upsert({
        // Campo único para verificar se já existe
        where: { name: 'ADMIN' },
        // Se já existir, não faz nada
        update: {},
        // Se não existir, cria
        create: {
            name: 'ADMIN',
            description: 'Permissão de administrador',
        },
    })
    const userAdmin = await prisma.user.upsert({
        where: { email: process.env.EMAIL_ADMIN },
        update: {},
        create: {
            username: 'admin',
            email: process.env.EMAIL_ADMIN,
            password: process.env.PASSWORD_ADMIN,
        },
    })
}

main().then(async () => {
    await prisma.$disconnect()
})
    .catch(async (e) => {
        await prisma.$disconnect()
        process.exit(1)
    })
