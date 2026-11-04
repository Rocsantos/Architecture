import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
    const email = process.env.EMAIL_ADMIN
    const senha = process.env.PASSWORD_ADMIN
    if (!email || !senha) {
        throw new Error('Defina EMAIL_ADMIN e PASSWORD_ADMIN no .env para executar o seed.')
    }

    // Permissão ADMIN (exigida para alterar as configurações da plataforma)
    const permissaoAdmin = await prisma.permissao.upsert({
        where: { name: 'ADMIN' },
        update: {},
        create: {
            name: 'ADMIN',
            desc: 'Permissão de administrador',
        },
    })

    // Usuário administrador inicial
    await prisma.usuario.upsert({
        where: { email },
        update: { permissaoId: permissaoAdmin.id },
        create: {
            username: 'admin',
            email,
            password: await bcrypt.hash(senha, 10),
            permissaoId: permissaoAdmin.id,
        },
    })
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
        process.exit(1)
    })
