import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'

const prisma = new PrismaClient()

// Catálogo fixo do checklist. A ordem define a ordem na tela.
const PERMISSOES = [
    { entidade: 'CLIENTE', nome: 'Clientes', descricao: 'Pessoa física, jurídica e imóveis' },
    { entidade: 'LEAD', nome: 'Leads', descricao: 'Interessados que ainda não são clientes. Para converter em cliente, marque também Criar em Clientes' },
    { entidade: 'OS', nome: 'Ordens de Serviço', descricao: 'Serviços, etapa da linha do tempo e situação. A OS nasce num projeto: para criar, marque também Ver em Projetos. Responsável e revisor mudam a situação da própria OS mesmo sem Editar' },
    { entidade: 'DOCUMENTO', nome: 'Documentos', descricao: 'Documentos de clientes e de OS' },
    { entidade: 'TIPO_SERVICO', nome: 'Tipos de Serviço', descricao: 'Associações, fases e etapas: os templates do fluxograma. Consulta aberta a quem está logado' },
    { entidade: 'SITUACAO', nome: 'Situações', descricao: 'Consulta aberta a quem está logado' },
    { entidade: 'USUARIO', nome: 'Usuários', descricao: 'Tela Equipe. Quem edita pode trocar o cargo dos usuários' },
    { entidade: 'CARGO', nome: 'Cargos', descricao: 'Quem edita pode ampliar as próprias permissões' },
    { entidade: 'CONFIGURACAO', nome: 'Configurações', descricao: 'Consulta aberta a quem está logado' },
    { entidade: 'CONTRATO', nome: 'Contratos', descricao: 'Versões, aditivos e PDF assinado. Gerar versão e enviar o PDF assinado exigem Editar. Para criar, marque também Ver em Clientes' },
    { entidade: 'MODELO_CONTRATO', nome: 'Modelos de Contrato', descricao: 'Consulta aberta a quem está logado' },
    { entidade: 'PROJETO', nome: 'Projetos', descricao: 'Nasce na assinatura do contrato, com a linha do tempo copiada dos templates. Editar inclui o fluxograma do projeto' },
    { entidade: 'TAG', nome: 'Tags', descricao: 'Catálogo de tags das OS. Consulta aberta a quem está logado. Marcar tags numa OS segue a regra da OS: responsável, revisor ou quem edita OS' },
    { entidade: 'BRIEFING', nome: 'Briefings', descricao: 'Briefings de clientes e leads, respostas e relatório. Criar os imóveis do briefing para o contrato exige também Criar ou Editar em Clientes' },
    { entidade: 'MODELO_BRIEFING', nome: 'Modelos de Briefing', descricao: 'Formulários de briefing reutilizáveis. Consulta aberta a quem está logado' },
]

// Ações por letra: V (ver), C (criar), E (editar), X (excluir)
const CARGOS: { nome: string; descricao: string; permissoes: Record<string, string> }[] = [
    // Fixo: o PermissaoGuard libera tudo e a API não permite editar nem desativar
    { nome: 'ADMIN', descricao: 'Acesso total ao sistema. Cargo fixo', permissoes: {} },
    {
        nome: 'SOCIO',
        descricao: 'Gerencia clientes, OS e catálogos e pode desativar registros',
        permissoes: {
            CLIENTE: 'VCEX', LEAD: 'VCEX', OS: 'VCEX', DOCUMENTO: 'VCEX', TIPO_SERVICO: 'CEX', SITUACAO: 'CEX',
            CONTRATO: 'VCEX', MODELO_CONTRATO: 'CEX', PROJETO: 'VCEX', TAG: 'CEX', BRIEFING: 'VCEX', MODELO_BRIEFING: 'CEX',
        },
    },
    {
        nome: 'ARQUITETO',
        descricao: 'Altera clientes e consulta OS e catálogos',
        permissoes: { CLIENTE: 'VCE', LEAD: 'VCE', OS: 'V', DOCUMENTO: 'VCE', CONTRATO: 'V', PROJETO: 'V', BRIEFING: 'VCE' },
    },
    {
        nome: 'ADMINISTRATIVO',
        descricao: 'Cadastra clientes e contratos e consulta OS',
        permissoes: { CLIENTE: 'VCE', LEAD: 'VCE', OS: 'V', DOCUMENTO: 'VCE', CONTRATO: 'VCE', PROJETO: 'VCE', BRIEFING: 'VCE' },
    },
    {
        nome: 'ESTAGIARIO',
        descricao: 'Altera clientes e OS, sem desativar registros',
        permissoes: { CLIENTE: 'VCE', LEAD: 'VCE', OS: 'VCE', DOCUMENTO: 'VCE', CONTRATO: 'V', PROJETO: 'V', BRIEFING: 'V' },
    },
]

// Categorias fixas da situação. A regra do revisor (regra 7) usa o código.
const CATEGORIAS_SITUACAO = [
    { codigo: 'A_FAZER', nome: 'A fazer' },
    { codigo: 'EM_ANDAMENTO', nome: 'Em andamento' },
    { codigo: 'EM_REVISAO', nome: 'Em revisão' },
    { codigo: 'CONCLUIDA', nome: 'Concluída' },
    { codigo: 'ATRASADA', nome: 'Atrasada' },
]

// Nome e cor são do escritório: o seed só cria as que faltam
const SITUACOES = [
    { nome: 'EM NEGOCIAÇÃO', cor: '#DAD9DE', categoria: 'A_FAZER' },
    { nome: 'INICIADO', cor: '#90CAF9', categoria: 'A_FAZER' },
    { nome: 'EM ANDAMENTO', cor: '#26C6DA', categoria: 'EM_ANDAMENTO' },
    { nome: 'EM REVISÃO', cor: '#FFB74D', categoria: 'EM_REVISAO' },
    { nome: 'FINALIZADO', cor: '#98FB98', categoria: 'CONCLUIDA' },
    { nome: 'ENTREGUE', cor: '#2E8C4F', categoria: 'CONCLUIDA' },
]

// Situações do contrato: lista fixa, mudada só pelo sistema (backend/src/contrato/contrato/contrato.service.ts)
const SITUACOES_CONTRATO = [
    { codigo: 'RASCUNHO', nome: 'Rascunho' },
    { codigo: 'AGUARDANDO_ASSINATURA', nome: 'Aguardando assinatura' },
    { codigo: 'ASSINADO', nome: 'Assinado' },
]

// Categorias dos documentos da OS (ADR 014). REVISAO: só o revisor anexa ou devolve um documento assim
const CATEGORIAS_DOCUMENTO_OS = [
    { codigo: 'ENTRADA', nome: 'Entrada' },
    { codigo: 'SAIDA', nome: 'Saída' },
    { codigo: 'REVISAO', nome: 'Revisão' },
]

// Canais de origem do lead e do contato de PF, PJ e proprietário do imóvel
const MEIOS_CONTATO = ['WhatsApp', 'Instagram', 'E-mail', 'Telefone', 'Indicação', 'Site']

// Tipos de imóvel (Imovel.tipoImovelId)
const TIPOS_IMOVEL = ['Casa', 'Apartamento', 'Terreno', 'Comercial']

// Tipos de campo do briefing (ADR 016). Os códigos ficam em backend/src/briefing/campos.ts
const TIPOS_CAMPO_BRIEFING = [
    { codigo: 'TITULO', nome: 'Título de seção' },
    { codigo: 'TEXTO_CURTO', nome: 'Texto curto' },
    { codigo: 'TEXTO_LONGO', nome: 'Texto longo' },
    { codigo: 'NUMERO', nome: 'Número' },
    { codigo: 'DATA', nome: 'Data' },
    { codigo: 'SIM_NAO', nome: 'Sim ou não' },
    { codigo: 'SELECAO', nome: 'Seleção (uma opção)' },
    { codigo: 'CHECKLIST', nome: 'Checklist' },
    { codigo: 'GRUPO', nome: 'Grupo repetível' },
    { codigo: 'ENDERECO_IMOVEL', nome: 'Endereço do imóvel' },
    { codigo: 'TIPO_IMOVEL', nome: 'Tipo de imóvel' },
    { codigo: 'AREA_TOTAL', nome: 'Área total do imóvel (m²)' },
    { codigo: 'AREA_UTIL', nome: 'Área útil do imóvel (m²)' },
    { codigo: 'TIPOS_SERVICO', nome: 'Tipos de serviço' },
]

type CampoDoExemplo = { tipo: string; rotulo: string; chave: string; obrigatorio?: boolean; comQuantidade?: boolean; opcoes?: string[]; campos?: CampoDoExemplo[] }

// Modelo predefinido, do exemplo do plano: criado uma vez, se ainda não existe, e editável pelo escritório
const MODELO_BRIEFING_EXEMPLO: { titulo: string; descricao: string; campos: CampoDoExemplo[] } = {
    titulo: 'Briefing residencial (exemplo)',
    descricao: 'Modelo inicial com uma casa por item do grupo. Duplique ou edite à vontade',
    campos: [
        { tipo: 'TIPOS_SERVICO', rotulo: 'Serviços de interesse', chave: 'servicos' },
        {
            tipo: 'GRUPO', rotulo: 'Casa', chave: 'casas', obrigatorio: true, campos: [
                { tipo: 'ENDERECO_IMOVEL', rotulo: 'Endereço', chave: 'endereco', obrigatorio: true },
                { tipo: 'TIPO_IMOVEL', rotulo: 'Tipo de imóvel', chave: 'tipoImovel', obrigatorio: true },
                { tipo: 'SELECAO', rotulo: 'Área do terreno', chave: 'terreno', opcoes: ['Até 250 m²', '250 a 500 m²', '500 a 1.000 m²', 'Acima de 1.000 m²'] },
                { tipo: 'SELECAO', rotulo: 'Tipo de projeto', chave: 'tipoProjeto', opcoes: ['Construção nova', 'Reforma', 'Ampliação'] },
                { tipo: 'SIM_NAO', rotulo: 'Para venda', chave: 'paraVenda' },
                { tipo: 'SIM_NAO', rotulo: 'Para alugar', chave: 'paraAlugar' },
                { tipo: 'AREA_TOTAL', rotulo: 'Tamanho (área total)', chave: 'areaTotal' },
                { tipo: 'NUMERO', rotulo: 'Preço', chave: 'preco' },
                {
                    tipo: 'CHECKLIST', rotulo: 'Ambientes', chave: 'ambientes', comQuantidade: true, opcoes: [
                        'Quarto', 'Suíte', 'Vaga para veículo', 'Área de serviço', 'Cozinha', 'Banheiro', 'Sala', 'Sala de jantar',
                        'Lavabo', 'Escritório', 'Lavanderia', 'Depósito', 'Despensa', 'Varanda', 'Churrasqueira', 'Piscina', 'Quintal',
                        'Salão de festas', 'Salão de jogos', 'Academia', 'Cinema', 'Sauna', 'Campo de futebol', 'Quadra de tênis',
                        'Quadra poliesportiva',
                    ],
                },
                { tipo: 'NUMERO', rotulo: 'Área mínima (m²)', chave: 'areaMinima' },
                { tipo: 'NUMERO', rotulo: 'Área máxima (m²)', chave: 'areaMaxima' },
            ],
        },
        { tipo: 'TEXTO_LONGO', rotulo: 'Observações gerais', chave: 'observacoes' },
    ],
}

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
    for (const categoria of CATEGORIAS_SITUACAO) {
        await prisma.categoriaSituacao.upsert({
            where: { codigo: categoria.codigo },
            update: { nome: categoria.nome },
            create: categoria,
        })
    }
    for (const { nome, cor, categoria } of SITUACOES) {
        const { id: categoriaId } = await prisma.categoriaSituacao.findUniqueOrThrow({ where: { codigo: categoria } })
        await prisma.situacao.upsert({ where: { nome }, update: {}, create: { nome, cor, categoriaId } })
    }
    for (const situacao of SITUACOES_CONTRATO) {
        await prisma.situacaoContrato.upsert({
            where: { codigo: situacao.codigo },
            update: { nome: situacao.nome },
            create: situacao,
        })
    }
    for (const categoria of CATEGORIAS_DOCUMENTO_OS) {
        await prisma.categoriaDocumentoOS.upsert({
            where: { codigo: categoria.codigo },
            update: { nome: categoria.nome },
            create: categoria,
        })
    }
    for (const nome of MEIOS_CONTATO) {
        await prisma.meioContato.upsert({ where: { nome }, update: {}, create: { nome } })
    }
    for (const nome of TIPOS_IMOVEL) {
        await prisma.tipoImovel.upsert({ where: { nome }, update: {}, create: { nome } })
    }
    for (const tipo of TIPOS_CAMPO_BRIEFING) {
        await prisma.tipoCampoBriefing.upsert({ where: { codigo: tipo.codigo }, update: { nome: tipo.nome }, create: tipo })
    }
    // O modelo de exemplo só é criado uma vez: depois, é do escritório
    if (!(await prisma.modeloBriefing.findUnique({ where: { titulo: MODELO_BRIEFING_EXEMPLO.titulo } }))) {
        const tipos = new Map((await prisma.tipoCampoBriefing.findMany()).map(t => [t.codigo, t.id]))
        const modelo = await prisma.modeloBriefing.create({
            data: { titulo: MODELO_BRIEFING_EXEMPLO.titulo, descricao: MODELO_BRIEFING_EXEMPLO.descricao },
        })
        const criarCampo = (campo: CampoDoExemplo, ordem: number, paiId: number | null) => prisma.campoModeloBriefing.create({
            data: {
                modeloBriefingId: modelo.id,
                paiId,
                tipoCampoId: tipos.get(campo.tipo) as number,
                rotulo: campo.rotulo,
                chave: campo.chave,
                obrigatorio: campo.obrigatorio ?? false,
                comQuantidade: campo.comQuantidade ?? false,
                ...(campo.opcoes && { opcoes: campo.opcoes }),
                ordem,
            },
        })
        for (const [i, campo] of MODELO_BRIEFING_EXEMPLO.campos.entries()) {
            const pai = await criarCampo(campo, i + 1, null)
            for (const [j, filho] of (campo.campos ?? []).entries()) await criarCampo(filho, j + 1, pai.id)
        }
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
