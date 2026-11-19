import { BadRequestException, ConflictException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ArrayNotEmpty, IsArray, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hashDoTexto, mesclar, valoresMesclagem } from '../mesclagem.js';
import { retratoDoContrato } from '../retrato.js';
import { criarProjetoDoContrato } from '../../projeto/linhaDoTempo/copiaTemplates.js';
import { TAMANHO_MAXIMO_TEXTO, validarCampos } from '../modeloContrato/modeloContrato.service.js';
import { CLIENTE_RESUMO } from '../../pessoas/cliente/cliente.service.js';
import { IMOVEL_RESUMO, validarImovelDoCliente } from '../../projeto/imovel/imovel.service.js';

/** Códigos de `SituacaoContrato`, populada no seed. Só esta service muda a situação. */
export const SITUACAO_CONTRATO = {
    RASCUNHO: 'RASCUNHO',
    AGUARDANDO_ASSINATURA: 'AGUARDANDO_ASSINATURA',
    ASSINADO: 'ASSINADO',
} as const;

type CodigoSituacao = (typeof SITUACAO_CONTRATO)[keyof typeof SITUACAO_CONTRATO];

export class IContrato {
    @ApiProperty({ description: 'Título do contrato', example: 'Reforma da residência' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiProperty({ description: 'ID do cliente', example: 1 })
    @IsInt()
    clienteId!: number;

    @ApiPropertyOptional({
        description: 'Empresa contratante, do próprio cliente e com representante legal. Vazio: contrato em nome da pessoa física. ' +
            'Obrigatório se o cliente não tem pessoa física',
        example: 2,
        nullable: true,
    })
    @IsOptional()
    @IsInt()
    pjId?: number | null;

    @ApiProperty({ description: 'ID do imóvel. Precisa ser do próprio cliente', example: 1 })
    @IsInt()
    imovelId!: number;

    @ApiProperty({ description: 'ID do modelo de contrato', example: 1 })
    @IsInt()
    modeloContratoId!: number;

    @ApiProperty({ description: 'IDs dos tipos de serviço contratados', example: [1, 3], type: [Number] })
    @IsArray()
    @ArrayNotEmpty()
    @IsInt({ each: true })
    tiposServicoIds!: number[];

    @ApiPropertyOptional({ description: 'Observação interna, fora do texto do contrato', example: 'Cliente prefere assinar presencialmente' })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    observacao?: string | null;
}

export class IContratoParcial extends PartialType(IContrato) { }

export interface IContratoFiltro {
    clienteId?: number;
    tipoServicoId?: number;
    titulo?: string;
}

export class IVersaoContrato {
    @ApiPropertyOptional({
        description: 'Texto da versão, que pode ter campos de mesclagem. Sem ele, usa o texto do modelo do contrato',
        example: 'CONTRATANTE: {{cliente.nome}}...',
    })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(TAMANHO_MAXIMO_TEXTO)
    texto?: string;
}

export class IAditivoContrato {
    @ApiProperty({ description: 'Título do aditivo', example: 'Inclusão do projeto de interiores' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiProperty({ description: 'Texto do aditivo, que pode ter campos de mesclagem', example: 'Fica incluído no contrato nº {{contrato.numero}}...' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(TAMANHO_MAXIMO_TEXTO)
    texto!: string;
}

export class IArquivoContrato {
    @ApiProperty({
        description: 'Caminho do PDF gravado pelo desktop na pasta do cliente',
        example: String.raw`\\servidor\Clientes\42 - Maria\Contrato 7 - versao 1.pdf`,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    localizado!: string;
}

export class IAssinaturaContrato extends IArquivoContrato {
    @ApiProperty({ description: 'Data em que o documento foi assinado', example: '2026-11-09' })
    @IsDateString()
    dataAssinatura!: string;
}

const DOCUMENTO_RESUMO = { select: { id: true, descricao: true, localizado: true } } as const;
const AUTOR = { select: { id: true, username: true } } as const;

const INCLUDE_LISTA = {
    cliente: CLIENTE_RESUMO,
    pj: { select: { id: true, razaoSocial: true, cnpj: true, representante: { select: { id: true, nome: true } } } },
    imovel: IMOVEL_RESUMO,
    modelo: { select: { id: true, titulo: true, tipoServicoId: true } },
    situacao: true,
    // Os pais de cada tipo, para a tela agrupar os filhos marcados (ADR 012)
    tiposServico: { include: { tipoServico: { select: { id: true, titulo: true, referentes: { select: { servicoPaiId: true } } } } } },
    _count: { select: { versoes: true, aditivos: true } },
} satisfies Prisma.ContratoInclude;

/** Dados do cadastro gravados no selo (ADR 012), com os tipos na ordem da árvore */
const RETRATO = { include: { tiposServico: { orderBy: { ordem: 'asc' } } } } satisfies Prisma.RetratoContratoDefaultArgs;

const INCLUDE_VERSAO = {
    criadoPor: AUTOR, documento: DOCUMENTO_RESUMO, documentoAssinado: DOCUMENTO_RESUMO, retrato: RETRATO,
} satisfies Prisma.VersaoContratoInclude;
const INCLUDE_ADITIVO = {
    criadoPor: AUTOR, documento: DOCUMENTO_RESUMO, documentoAssinado: DOCUMENTO_RESUMO, retrato: RETRATO,
} satisfies Prisma.AditivoContratoInclude;

const INCLUDE_CONTRATO = {
    ...INCLUDE_LISTA,
    projeto: { select: { id: true, titulo: true, ativo: true } },
    versoes: { include: INCLUDE_VERSAO, orderBy: { numero: 'desc' } },
    aditivos: { include: INCLUDE_ADITIVO, orderBy: { numero: 'desc' } },
} satisfies Prisma.ContratoInclude;

/** Tudo o que os campos de mesclagem e o retrato do selo leem */
const INCLUDE_MESCLAGEM = {
    cliente: { include: { pf: { include: { rg: true, estadocivil: true } } } },
    pj: { include: { representante: { include: { rg: true, estadocivil: true } } } },
    imovel: {
        include: {
            tipo: true,
            proprietarioPf: { select: { nome: true, cpf: true } },
            proprietarioPj: { select: { razaoSocial: true, cnpj: true } },
            proprietarioMeioContato: true,
        },
    },
    tiposServico: { include: { tipoServico: { include: { referentes: { select: { servicoPaiId: true } } } } } },
    modelo: true,
    situacao: true,
} satisfies Prisma.ContratoInclude;

const ASSINADO_CONFLITO = 'Contrato assinado: registre a mudança num aditivo.';
const SEM_REPRESENTANTE = 'Cadastre o representante legal da empresa antes de emitir o contrato em nome dela.';

const unicos = (ids: number[]) => [...new Set(ids)];

@Injectable()
export class ContratoService {
    constructor(private readonly prisma: PrismaService) { }

    async contratoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IContratoFiltro = {}) {
        try {
            const where: Prisma.ContratoWhereInput = {
                ativo: true,
                ...(filtros.clienteId && { clienteId: filtros.clienteId }),
                ...(filtros.tipoServicoId && { tiposServico: { some: { tipoServicoId: filtros.tipoServicoId } } }),
                ...(filtros.titulo && { titulo: { contains: filtros.titulo } }),
            };
            const [total, contratos] = await Promise.all([
                this.prisma.contrato.count({ where }),
                this.prisma.contrato.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: { id: 'desc' },
                    include: INCLUDE_LISTA,
                }),
            ]);
            return { total, pagina, tamanho, contratos };
        } catch (erro) {
            throw erro;
        }
    }

    /** Contrato com as versões e os aditivos, do mais novo para o mais antigo */
    async contratoBuscarPorId(id: number) {
        try {
            const contrato = await this.prisma.contrato.findFirst({ where: { id, ativo: true }, include: INCLUDE_CONTRATO });
            if (!contrato) {
                throw new NotFoundException(`Contrato com ID ${id} não encontrado.`);
            }
            return contrato;
        } catch (erro) {
            throw erro;
        }
    }

    /** Texto do modelo já mesclado com os dados do contrato, para revisar antes de gerar a versão */
    async contratoBuscarPrevia(id: number) {
        try {
            const contrato = await this.buscarParaMesclagem(id);
            return { texto: mesclar(contrato.modelo.texto, valoresMesclagem(contrato)) };
        } catch (erro) {
            throw erro;
        }
    }

    async contratoCadastrar(data: IContrato) {
        try {
            await this.validarClienteImovel(data.clienteId, data.imovelId);
            await this.validarContratante(data.clienteId, data.pjId);
            await this.validarModelo(data.modeloContratoId);
            await this.validarTipos(data.tiposServicoIds);

            const situacaoContratoId = await this.situacaoId(this.prisma, SITUACAO_CONTRATO.RASCUNHO);
            return await this.prisma.contrato.create({
                data: {
                    titulo: data.titulo,
                    observacao: data.observacao,
                    clienteId: data.clienteId,
                    pjId: data.pjId ?? null,
                    imovelId: data.imovelId,
                    modeloContratoId: data.modeloContratoId,
                    situacaoContratoId,
                    tiposServico: { create: unicos(data.tiposServicoIds).map(tipoServicoId => ({ tipoServicoId })) },
                },
                include: INCLUDE_CONTRATO,
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Depois da assinatura, só título e observação mudam. Cliente, empresa, imóvel, modelo e tipos ficam presos à versão assinada. */
    async contratoAtualizar(id: number, data: IContratoParcial) {
        try {
            const atual = await this.contratoBuscarPorId(id);
            const tiposAtuais = atual.tiposServico.map(t => t.tipoServicoId).sort((a, b) => a - b);
            const tiposNovos = data.tiposServicoIds && unicos(data.tiposServicoIds).sort((a, b) => a - b);

            const mudaCliente = data.clienteId !== undefined && data.clienteId !== atual.clienteId;
            const mudaPj = data.pjId !== undefined && data.pjId !== atual.pjId;
            const mudaImovel = data.imovelId !== undefined && data.imovelId !== atual.imovelId;
            const mudaModelo = data.modeloContratoId !== undefined && data.modeloContratoId !== atual.modeloContratoId;
            const mudaTipos = tiposNovos !== undefined && tiposNovos.join() !== tiposAtuais.join();

            if ((mudaCliente || mudaPj || mudaImovel || mudaModelo || mudaTipos) && atual.situacao.codigo === SITUACAO_CONTRATO.ASSINADO) {
                throw new ConflictException(ASSINADO_CONFLITO);
            }
            if (mudaCliente || mudaImovel) {
                await this.validarClienteImovel(data.clienteId ?? atual.clienteId, data.imovelId ?? atual.imovelId);
            }
            if (mudaCliente || mudaPj) {
                await this.validarContratante(data.clienteId ?? atual.clienteId, data.pjId !== undefined ? data.pjId : atual.pjId);
            }
            if (mudaModelo) await this.validarModelo(data.modeloContratoId!);
            if (mudaTipos) await this.validarTipos(tiposNovos);

            return await this.prisma.$transaction(async (tx) => {
                if (mudaTipos) {
                    await tx.contratoTipoServico.deleteMany({ where: { contratoId: id } });
                    await tx.contratoTipoServico.createMany({ data: tiposNovos.map(tipoServicoId => ({ contratoId: id, tipoServicoId })) });
                }
                return tx.contrato.update({
                    where: { id },
                    data: {
                        ...(data.titulo !== undefined && { titulo: data.titulo }),
                        ...(data.observacao !== undefined && { observacao: data.observacao }),
                        ...(mudaCliente && { clienteId: data.clienteId }),
                        ...(mudaPj && { pjId: data.pjId ?? null }),
                        ...(mudaImovel && { imovelId: data.imovelId }),
                        ...(mudaModelo && { modeloContratoId: data.modeloContratoId }),
                    },
                    include: INCLUDE_CONTRATO,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o contrato, mesmo assinado (decisão do usuário, ADR 007). Versões, aditivos e PDFs ficam no banco. */
    async contratoDeletar(id: number) {
        try {
            await this.contratoBuscarPorId(id);
            await this.prisma.contrato.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    /** Sela uma versão nova: mescla o texto, grava o hash e o retrato do cadastro e passa o contrato a "aguardando assinatura". */
    async contratoCadastrarVersao(id: number, data: IVersaoContrato, usuarioId: string) {
        try {
            const contrato = await this.buscarParaMesclagem(id);
            if (contrato.situacao.codigo === SITUACAO_CONTRATO.ASSINADO) {
                throw new ConflictException(ASSINADO_CONFLITO);
            }
            exigirQuemAssina(contrato);
            const base = data.texto ?? contrato.modelo.texto;
            validarCampos(base);
            const texto = mesclar(base, valoresMesclagem(contrato));

            return await this.prisma.$transaction(async (tx) => {
                const ultima = await tx.versaoContrato.aggregate({ where: { contratoId: id }, _max: { numero: true } });
                const retrato = await tx.retratoContrato.create({ data: retratoDoContrato(contrato), select: { id: true } });
                const versao = await tx.versaoContrato.create({
                    data: {
                        contratoId: id,
                        numero: (ultima._max.numero ?? 0) + 1,
                        texto,
                        hash: hashDoTexto(texto),
                        criadoPorId: usuarioId,
                        retratoId: retrato.id,
                    },
                    include: INCLUDE_VERSAO,
                });
                await tx.contrato.update({
                    where: { id },
                    data: { situacaoContratoId: await this.situacaoId(tx, SITUACAO_CONTRATO.AGUARDANDO_ASSINATURA) },
                });
                return versao;
            });
        } catch (erro) {
            throw traduzirNumeroRepetido(erro);
        }
    }

    /** Guarda o caminho do PDF gerado no desktop. Gerar de novo substitui o caminho anterior. */
    async contratoRegistrarPdfVersao(id: number, versaoId: number, data: IArquivoContrato) {
        try {
            const versao = await this.prisma.versaoContrato.findFirst({
                where: { id: versaoId, contratoId: id, contrato: { ativo: true } },
                include: { contrato: { select: { clienteId: true } } },
            });
            if (!versao) {
                throw new NotFoundException(`Versão ${versaoId} do contrato ${id} não encontrada.`);
            }
            return await this.prisma.$transaction(async (tx) => {
                const documentoId = await this.gravarDocumento(
                    tx, versao.documentoId, `Contrato nº ${id} - versão ${versao.numero}`, data.localizado, versao.contrato.clienteId,
                );
                return tx.versaoContrato.update({ where: { id: versaoId }, data: { documentoId }, include: INCLUDE_VERSAO });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Liga o PDF assinado à última versão e marca o contrato como assinado (regra 9).
     * Na mesma transação nasce o projeto, com a linha do tempo copiada dos templates (regra 2, ADR 013).
     */
    async contratoAssinarVersao(id: number, versaoId: number, data: IAssinaturaContrato) {
        try {
            const contrato = await this.contratoBuscarPorId(id);
            if (contrato.situacao.codigo === SITUACAO_CONTRATO.ASSINADO) {
                throw new ConflictException('O contrato já está assinado.');
            }
            const versao = contrato.versoes.find(v => v.id === versaoId);
            if (!versao) {
                throw new NotFoundException(`Versão ${versaoId} do contrato ${id} não encontrada.`);
            }
            if (versao.id !== contrato.versoes[0].id) {
                throw new ConflictException(`Só a última versão (${contrato.versoes[0].numero}) pode ser assinada.`);
            }
            return await this.prisma.$transaction(async (tx) => {
                const documentoAssinadoId = await this.gravarDocumento(
                    tx, null, `Contrato nº ${id} - versão ${versao.numero} assinada`, data.localizado, contrato.clienteId,
                );
                await tx.contrato.update({
                    where: { id },
                    data: { situacaoContratoId: await this.situacaoId(tx, SITUACAO_CONTRATO.ASSINADO) },
                });
                if (!contrato.projeto) {
                    await criarProjetoDoContrato(tx, {
                        id,
                        titulo: contrato.titulo,
                        tipoServicoIds: contrato.tiposServico.map(t => t.tipoServicoId),
                    });
                }
                return tx.versaoContrato.update({
                    where: { id: versaoId },
                    data: { documentoAssinadoId, assinadaEm: new Date(data.dataAssinatura) },
                    include: INCLUDE_VERSAO,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Sela um aditivo. Só existe depois da assinatura: antes dela, a mudança gera uma versão nova (regra 8). */
    async contratoCadastrarAditivo(id: number, data: IAditivoContrato, usuarioId: string) {
        try {
            const contrato = await this.buscarParaMesclagem(id);
            if (contrato.situacao.codigo !== SITUACAO_CONTRATO.ASSINADO) {
                throw new ConflictException('Aditivo só depois da assinatura. Antes dela, gere uma nova versão.');
            }
            exigirQuemAssina(contrato);
            validarCampos(data.texto);
            const texto = mesclar(data.texto, valoresMesclagem(contrato));

            return await this.prisma.$transaction(async (tx) => {
                const ultimo = await tx.aditivoContrato.aggregate({ where: { contratoId: id }, _max: { numero: true } });
                const retrato = await tx.retratoContrato.create({ data: retratoDoContrato(contrato), select: { id: true } });
                return tx.aditivoContrato.create({
                    data: {
                        contratoId: id,
                        numero: (ultimo._max.numero ?? 0) + 1,
                        titulo: data.titulo,
                        texto,
                        hash: hashDoTexto(texto),
                        criadoPorId: usuarioId,
                        retratoId: retrato.id,
                    },
                    include: INCLUDE_ADITIVO,
                });
            });
        } catch (erro) {
            throw traduzirNumeroRepetido(erro);
        }
    }

    async contratoRegistrarPdfAditivo(id: number, aditivoId: number, data: IArquivoContrato) {
        try {
            const aditivo = await this.buscarAditivo(id, aditivoId);
            return await this.prisma.$transaction(async (tx) => {
                const documentoId = await this.gravarDocumento(
                    tx, aditivo.documentoId, `Contrato nº ${id} - aditivo ${aditivo.numero}`, data.localizado, aditivo.contrato.clienteId,
                );
                return tx.aditivoContrato.update({ where: { id: aditivoId }, data: { documentoId }, include: INCLUDE_ADITIVO });
            });
        } catch (erro) {
            throw erro;
        }
    }

    async contratoAssinarAditivo(id: number, aditivoId: number, data: IAssinaturaContrato) {
        try {
            const aditivo = await this.buscarAditivo(id, aditivoId);
            if (aditivo.documentoAssinadoId) {
                throw new ConflictException('O aditivo já está assinado.');
            }
            return await this.prisma.$transaction(async (tx) => {
                const documentoAssinadoId = await this.gravarDocumento(
                    tx, null, `Contrato nº ${id} - aditivo ${aditivo.numero} assinado`, data.localizado, aditivo.contrato.clienteId,
                );
                return tx.aditivoContrato.update({
                    where: { id: aditivoId },
                    data: { documentoAssinadoId, assinadoEm: new Date(data.dataAssinatura) },
                    include: INCLUDE_ADITIVO,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    private async buscarParaMesclagem(id: number) {
        const contrato = await this.prisma.contrato.findFirst({ where: { id, ativo: true }, include: INCLUDE_MESCLAGEM });
        if (!contrato) {
            throw new NotFoundException(`Contrato com ID ${id} não encontrado.`);
        }
        return contrato;
    }

    private async buscarAditivo(id: number, aditivoId: number) {
        const aditivo = await this.prisma.aditivoContrato.findFirst({
            where: { id: aditivoId, contratoId: id, contrato: { ativo: true } },
            include: { contrato: { select: { clienteId: true } } },
        });
        if (!aditivo) {
            throw new NotFoundException(`Aditivo ${aditivoId} do contrato ${id} não encontrado.`);
        }
        return aditivo;
    }

    /** Regra 1: o imóvel do contrato está vinculado ao próprio cliente (ADR 011). */
    private async validarClienteImovel(clienteId: number, imovelId: number) {
        const cliente = await this.prisma.cliente.findFirst({ where: { id: clienteId, ativo: true }, select: { id: true } });
        if (!cliente) {
            throw new NotFoundException(`Cliente com ID ${clienteId} não encontrado.`);
        }
        await validarImovelDoCliente(this.prisma, imovelId, clienteId);
    }

    /**
     * Valida em nome de quem o contrato sai (ADR 010): a empresa precisa ser do cliente e ter representante legal.
     * Sem empresa, o cliente precisa ter pessoa física.
     */
    private async validarContratante(clienteId: number, pjId?: number | null) {
        if (pjId) {
            const vinculo = await this.prisma.clientePessoaJuridica.findUnique({
                where: { clienteId_pjId: { clienteId, pjId } },
                select: { pj: { select: { representanteId: true } } },
            });
            if (!vinculo) {
                throw new BadRequestException('A empresa não pertence ao cliente do contrato.');
            }
            if (!vinculo.pj.representanteId) {
                throw new BadRequestException(SEM_REPRESENTANTE);
            }
            return;
        }
        const cliente = await this.prisma.cliente.findUnique({ where: { id: clienteId }, select: { pfId: true } });
        if (!cliente?.pfId) {
            throw new BadRequestException('O cliente não tem pessoa física: escolha a empresa contratante.');
        }
    }

    private async validarModelo(modeloContratoId: number) {
        const modelo = await this.prisma.modeloContrato.findFirst({ where: { id: modeloContratoId, ativo: true }, select: { id: true } });
        if (!modelo) {
            throw new NotFoundException(`Modelo de contrato com ID ${modeloContratoId} não encontrado.`);
        }
    }

    private async validarTipos(tiposServicoIds: number[]) {
        const ids = unicos(tiposServicoIds);
        const encontrados = await this.prisma.tipoServico.count({ where: { id: { in: ids }, ativo: true } });
        if (encontrados !== ids.length) {
            throw new NotFoundException('Um ou mais tipos de serviço não foram encontrados.');
        }
    }

    private async situacaoId(client: Prisma.TransactionClient, codigo: CodigoSituacao) {
        const situacao = await client.situacaoContrato.findUnique({ where: { codigo }, select: { id: true } });
        if (!situacao) {
            throw new InternalServerErrorException(`Situação de contrato ${codigo} não cadastrada. Rode o seed: npx prisma db seed.`);
        }
        return situacao.id;
    }

    /**
     * Cria o registro de `Documento` ligado ao cliente, para o arquivo aparecer na ficha dele.
     * Se o documento já existe (PDF gerado de novo no mesmo caminho), só atualiza o caminho.
     */
    private async gravarDocumento(
        tx: Prisma.TransactionClient, documentoId: number | null, descricao: string, localizado: string, clienteId: number,
    ) {
        if (documentoId) {
            await tx.documento.update({ where: { id: documentoId }, data: { localizado } });
            return documentoId;
        }
        const documento = await tx.documento.create({
            data: { descricao, localizado, clientes: { create: { clienteId } } },
            select: { id: true },
        });
        return documento.id;
    }
}

/** O representante pode ter sido removido da empresa depois de criado o contrato: confere de novo ao selar o texto. */
function exigirQuemAssina(contrato: { pjId: number | null; pj: { representante: unknown } | null; cliente: { pf: unknown } }) {
    if (contrato.pjId ? !contrato.pj?.representante : !contrato.cliente.pf) {
        throw new BadRequestException(contrato.pjId ? SEM_REPRESENTANTE : 'O cliente não tem pessoa física: escolha a empresa contratante.');
    }
}

/** Duas versões geradas ao mesmo tempo disputam o mesmo número: o `@@unique([contratoId, numero])` recusa a segunda. */
function traduzirNumeroRepetido(erro: unknown) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        return new ConflictException('Outra versão ou aditivo foi gerado ao mesmo tempo. Tente de novo.');
    }
    return erro;
}
