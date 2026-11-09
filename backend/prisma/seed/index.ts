import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'

const prisma = new PrismaClient()

// Catálogo fixo do checklist. A ordem define a ordem na tela.
const PERMISSOES = [
    { entidade: 'CLIENTE', nome: 'Clientes', descricao: 'Pessoa física, jurídica e endereços' },
    { entidade: 'OS', nome: 'Ordens de Serviço', descricao: 'Serviços da OS e linha do tempo. Para criar OS, marque também Ver em Clientes' },
    { entidade: 'DOCUMENTO', nome: 'Documentos', descricao: 'Documentos de clientes e de OS' },
    { entidade: 'TIPO_SERVICO', nome: 'Tipos de Serviço', descricao: 'Associações e etapas. Consulta aberta a quem está logado' },
    { entidade: 'SITUACAO', nome: 'Situações', descricao: 'Consulta aberta a quem está logado' },
    { entidade: 'USUARIO', nome: 'Usuários', descricao: 'Tela Equipe. Quem edita pode trocar o cargo dos usuários' },
    { entidade: 'CARGO', nome: 'Cargos', descricao: 'Quem edita pode ampliar as próprias permissões' },
    { entidade: 'CONFIGURACAO', nome: 'Configurações', descricao: 'Consulta aberta a quem está logado' },
    { entidade: 'CONTRATO', nome: 'Contratos', descricao: 'Versões, aditivos e PDF assinado. Gerar versão e enviar o PDF assinado exigem Editar. Para criar, marque também Ver em Clientes' },
    { entidade: 'MODELO_CONTRATO', nome: 'Modelos de Contrato', descricao: 'Consulta aberta a quem está logado' },
]

// Ações por letra: V (ver), C (criar), E (editar), X (excluir)
const CARGOS: { nome: string; descricao: string; permissoes: Record<string, string> }[] = [
    // Fixo: o PermissaoGuard libera tudo e a API não permite editar nem desativar
    { nome: 'ADMIN', descricao: 'Acesso total ao sistema. Cargo fixo', permissoes: {} },
    {
        nome: 'SOCIO',
        descricao: 'Gerencia clientes, OS e catálogos e pode desativar registros',
        permissoes: {
            CLIENTE: 'VCEX', OS: 'VCEX', DOCUMENTO: 'VCEX', TIPO_SERVICO: 'CEX', SITUACAO: 'CEX',
            CONTRATO: 'VCEX', MODELO_CONTRATO: 'CEX',
        },
    },
    {
        nome: 'ARQUITETO',
        descricao: 'Altera clientes e consulta OS e catálogos',
        permissoes: { CLIENTE: 'VCE', OS: 'V', DOCUMENTO: 'VCE', CONTRATO: 'V' },
    },
    {
        nome: 'ADMINISTRATIVO',
        descricao: 'Cadastra clientes e contratos e consulta OS',
        permissoes: { CLIENTE: 'VCE', OS: 'V', DOCUMENTO: 'VCE', CONTRATO: 'VCE' },
    },
    {
        nome: 'ESTAGIARIO',
        descricao: 'Altera clientes e OS, sem desativar registros',
        permissoes: { CLIENTE: 'VCE', OS: 'VCE', DOCUMENTO: 'VCE', CONTRATO: 'V' },
    },
]

const SITUACOES = [
    { nome: 'EM NEGOCIAÇÃO', cor: '#DAD9DE' },
    { nome: 'INICIADO', cor: '#90CAF9' },
    { nome: 'EM ANDAMENTO', cor: '#26C6DA' },
    { nome: 'FINALIZADO', cor: '#98FB98' },
    { nome: 'ENTREGUE', cor: '#2E8C4F' },
]

// Situações do contrato: lista fixa, mudada só pelo sistema (backend/src/contrato/contrato/contrato.service.ts)
const SITUACOES_CONTRATO = [
    { codigo: 'RASCUNHO', nome: 'Rascunho' },
    { codigo: 'AGUARDANDO_ASSINATURA', nome: 'Aguardando assinatura' },
    { codigo: 'ASSINADO', nome: 'Assinado' },
]

const TAGS = [
    { nome: 'A SER REVISADO', cor: '#2EA835' },
    { nome: 'ATRASADO', cor: '#C93F3F' },
    { nome: 'EM DIA', cor: '#DAD9DE' },
    { nome: 'ADIANTADO', cor: '#98FB98' },
    { nome: 'ALERTA', cor: '#FDFA72' },
    { nome: 'URGENTE', cor: '#FF3707' },
]

async function main() {
    const email = process.env.EMAIL_ADMIN
    const senha = process.env.PASSWORD_ADMIN
    if (!email || !senha) {
        throw new Error('Defina EMAIL_ADMIN e PASSWORD_ADMIN no .env para executar o seed.')
    }

    // O catálogo é definido pelo produto: o seed mantém nome e descrição atualizados
    for (const permissao of PERMISSOES) {
        await prisma.permissao.upsert({
            where: { entidade: permissao.entidade },
            update: { nome: permissao.nome, descricao: permissao.descricao },
            create: permissao,
        })
    }

    // `update: {}`: o seed só cria o que falta e preserva o que o escritório editou
    for (const { nome, descricao, permissoes } of CARGOS) {
        const cargo = await prisma.cargo.upsert({ where: { nome }, update: {}, create: { nome, descricao } })
        for (const [entidade, acoes] of Object.entries(permissoes)) {
            const permissao = await prisma.permissao.findUniqueOrThrow({ where: { entidade } })
            await prisma.cargoPermissao.upsert({
                where: { cargoId_permissaoId: { cargoId: cargo.id, permissaoId: permissao.id } },
                update: {},
                create: {
                    cargoId: cargo.id,
                    permissaoId: permissao.id,
                    ver: acoes.includes('V'),
                    criar: acoes.includes('C'),
                    editar: acoes.includes('E'),
                    excluir: acoes.includes('X'),
                },
            })
        }
    }
    for (const situacao of SITUACOES) {
        await prisma.situacao.upsert({ where: { nome: situacao.nome }, update: {}, create: situacao })
    }
    for (const situacao of SITUACOES_CONTRATO) {
        await prisma.situacaoContrato.upsert({
            where: { codigo: situacao.codigo },
            update: { nome: situacao.nome },
            create: situacao,
        })
    }
    for (const tag of TAGS) {
        // Tag.nome não é único no schema, então o upsert não se aplica
        const existente = await prisma.tag.findFirst({ where: { nome: tag.nome } })
        if (!existente) await prisma.tag.create({ data: tag })
    }

    const cargoAdmin = await prisma.cargo.findUniqueOrThrow({ where: { nome: 'ADMIN' } })

    // Usuário administrador inicial
    await prisma.usuario.upsert({
        where: { username: 'admin' },
        update: { cargoId: cargoAdmin.id },
        create: {
            username: 'admin',
            email,
            password: await bcrypt.hash(senha, 10),
            cargoId: cargoAdmin.id,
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
