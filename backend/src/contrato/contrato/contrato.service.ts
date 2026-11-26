import { BadRequestException, ConflictException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hashDoTexto, mesclar, valoresMesclagem } from '../mesclagem.js';
import { retratoDoContrato } from '../retrato.js';
import { criarProjetoDoContrato } from '../../projeto/linhaDoTempo/copiaTemplates.js';
import { TAMANHO_MAXIMO_TEXTO, validarCampos } from '../modeloContrato/modeloContrato.service.js';
import { CLIENTE_RESUMO } from '../../pessoas/cliente/cliente.service.js';
import { IMOVEL_RESUMO, validarImovelDoCliente } from '../../projeto/imovel/imovel.service.js';
import { valoresDoBriefingParaContrato } from '../../briefing/briefing/briefing.service.js';

/** Códigos de `SituacaoContrato`, populada no seed. Só esta service muda a situação. */
export const SITUACAO_CONTRATO = {
    RASCUNHO: 'RASCUNHO',
    AGUARDANDO_ASSINATURA: 'AGUARDANDO_ASSINATURA',
    ASSINADO: 'ASSINADO',
} as const;

type CodigoSituacao = (typeof SITUACAO_CONTRATO)[keyof typeof SITUACAO_CONTRATO];

/** Imóvel do contrato com os tipos marcados no checklist em árvore dele (ADR 016) */
export class IImovelDoContrato {
    @ApiProperty({ description: 'ID do imóvel. Precisa ser do próprio cliente', example: 1 })
    @IsInt()
    imovelId!: number;

    @ApiProperty({ description: 'IDs dos tipos de serviço contratados para o imóvel (pais e filhos)', example: [1, 3], type: [Number] })
    @IsArray()
    @ArrayNotEmpty()
    @IsInt({ each: true })
    tiposServicoIds!: number[];
}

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

    @ApiProperty({
        description: 'Imóveis do cliente, na ordem do contrato, cada um com os seus tipos de serviço. O primeiro é o de {{imovel.*}}',
        type: [IImovelDoContrato],
    })
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => IImovelDoContrato)
    imoveis!: IImovelDoContrato[];

    @ApiProperty({ description: 'ID do modelo de contrato', example: 1 })
    @IsInt()
    modeloContratoId!: number;

    @ApiPropertyOptional({ description: 'Briefing do mesmo cliente de onde o contrato nasce: as respostas viram {{briefing.chave}}', example: 4, nullable: true })
    @IsOptional()
    @IsInt()
    briefingId?: number | null;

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
    // Cada imóvel com os tipos marcados para ele e os pais de cada tipo, para a tela agrupar os filhos (ADRs 012 e 016)
    imoveis: {
        orderBy: { ordem: 'asc' },
        include: {
            imovel: IMOVEL_RESUMO,
            tiposServico: { include: { tipoServico: { select: { id: true, titulo: true, referentes: { select: { servicoPaiId: true } } } } } },
        },
    },
    modelo: { select: { id: true, titulo: true, tipoServicoId: true } },
    situacao: true,
    briefing: { select: { id: true, titulo: true } },
    _count: { select: { versoes: true, aditivos: true } },
} satisfies Prisma.ContratoInclude;

/** Dados do cadastro gravados no selo (ADRs 012 e 016): os imóveis, cada um com os tipos na ordem da árvore */
const RETRATO = {
    include: { imoveis: { orderBy: { ordem: 'asc' }, include: { tiposServico: { orderBy: { ordem: 'asc' } } } } },
} satisfies Prisma.RetratoContratoDefaultArgs;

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
    imoveis: {
        orderBy: { ordem: 'asc' },
        include: {
            imovel: {
                include: {
                    tipo: true,
                    proprietarioPf: { select: { nome: true, cpf: true } },
                    proprietarioPj: { select: { razaoSocial: true, cnpj: true } },
                    proprietarioMeioContato: true,
                },
            },
            tiposServico: { include: { tipoServico: { include: { referentes: { select: { servicoPaiId: true } } } } } },
        },
    },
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
            return { texto: mesclar(contrato.modelo.texto, await this.valores(contrato)) };
        } catch (erro) {
            throw erro;
        }
    }

    async contratoCadastrar(data: IContrato) {
        try {
            await this.validarCliente(data.clienteId);
            const imoveis = await this.validarImoveis(data.clienteId, data.imoveis);
            await this.validarContratante(data.clienteId, data.pjId);
            await this.validarModelo(data.modeloContratoId);
            if (data.briefingId) await this.validarBriefing(data.briefingId, data.clienteId);

            const situacaoContratoId = await this.situacaoId(this.prisma, SITUACAO_CONTRATO.RASCUNHO);
            return await this.prisma.$transaction(async (tx) => {
                const { id } = await tx.contrato.create({
                    data: {
                        titulo: data.titulo,
                        observacao: data.observacao,
                        clienteId: data.clienteId,
                        pjId: data.pjId ?? null,
                        briefingId: data.briefingId ?? null,
                        modeloContratoId: data.modeloContratoId,
                        situacaoContratoId,
                        imoveis: { create: imoveis.map((imovel, i) => ({ imovelId: imovel.imovelId, ordem: i + 1 })) },
                    },
                    select: { id: true },
                });
                await tx.contratoTipoServico.createMany({
                    data: imoveis.flatMap(imovel => imovel.tiposServicoIds.map(tipoServicoId => ({ contratoId: id, imovelId: imovel.imovelId, tipoServicoId }))),
                });
                return tx.contrato.findUniqueOrThrow({ where: { id }, include: INCLUDE_CONTRATO });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Depois da assinatura, só título e observação mudam. Cliente, empresa, imóveis, tipos, modelo e briefing
     * ficam presos à versão assinada. Com `imoveis`, a lista inteira é substituída.
     */
    async contratoAtualizar(id: number, data: IContratoParcial) {
        try {
            const atual = await this.contratoBuscarPorId(id);
            const imoveisAtuais = atual.imoveis.map(i => ({ imovelId: i.imovelId, tiposServicoIds: i.tiposServico.map(t => t.tipoServicoId) }));
            const clienteId = data.clienteId ?? atual.clienteId;

            const mudaCliente = data.clienteId !== undefined && data.clienteId !== atual.clienteId;
            const mudaPj = data.pjId !== undefined && data.pjId !== atual.pjId;
            const mudaImoveis = data.imoveis !== undefined && chaveDosImoveis(data.imoveis) !== chaveDosImoveis(imoveisAtuais);
            const mudaModelo = data.modeloContratoId !== undefined && data.modeloContratoId !== atual.modeloContratoId;
            const mudaBriefing = data.briefingId !== undefined && (data.briefingId ?? null) !== atual.briefingId;

            if ((mudaCliente || mudaPj || mudaImoveis || mudaModelo || mudaBriefing) && atual.situacao.codigo === SITUACAO_CONTRATO.ASSINADO) {
                throw new ConflictException(ASSINADO_CONFLITO);
            }
            if (mudaCliente) await this.validarCliente(clienteId);
            // Trocar o cliente exige conferir os imóveis de novo, mesmo os que ficam
            const imoveis = mudaImoveis || mudaCliente ? await this.validarImoveis(clienteId, data.imoveis ?? imoveisAtuais) : null;
            if (mudaCliente || mudaPj) {
                await this.validarContratante(clienteId, data.pjId !== undefined ? data.pjId : atual.pjId);
            }
            if (mudaModelo) await this.validarModelo(data.modeloContratoId!);
            const briefingId = data.briefingId !== undefined ? data.briefingId : atual.briefingId;
            if ((mudaBriefing || mudaCliente) && briefingId) await this.validarBriefing(briefingId, clienteId);

            return await this.prisma.$transaction(async (tx) => {
                if (imoveis && mudaImoveis) {
                    await tx.contratoTipoServico.deleteMany({ where: { contratoId: id } });
                    await tx.contratoImovel.deleteMany({ where: { contratoId: id } });
                    for (const [i, imovel] of imoveis.entries()) {
                        await tx.contratoImovel.create({ data: { contratoId: id, imovelId: imovel.imovelId, ordem: i + 1 } });
                        await tx.contratoTipoServico.createMany({
                            data: imovel.tiposServicoIds.map(tipoServicoId => ({ contratoId: id, imovelId: imovel.imovelId, tipoServicoId })),
                        });
                    }
                }
                return tx.contrato.update({
                    where: { id },
                    data: {
                        ...(data.titulo !== undefined && { titulo: data.titulo }),
                        ...(data.observacao !== undefined && { observacao: data.observacao }),
                        ...(mudaCliente && { clienteId: data.clienteId }),
                        ...(mudaPj && { pjId: data.pjId ?? null }),
                        ...(mudaModelo && { modeloContratoId: data.modeloContratoId }),
                        ...(mudaBriefing && { briefingId: data.briefingId ?? null }),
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
            const texto = mesclar(base, await this.valores(contrato));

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
                        imoveis: contrato.imoveis.map(i => ({ imovelId: i.imovelId, tipoServicoIds: i.tiposServico.map(t => t.tipoServicoId) })),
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
            const texto = mesclar(data.texto, await this.valores(contrato));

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

    /** Campos de mesclagem do contrato, com as respostas do briefing de origem (ADR 016) */
    private async valores(contrato: Awaited<ReturnType<ContratoService['buscarParaMesclagem']>>) {
        return valoresMesclagem(contrato, new Date(), await valoresDoBriefingParaContrato(this.prisma, contrato.briefingId));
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

    private async validarCliente(clienteId: number) {
        const cliente = await this.prisma.cliente.findFirst({ where: { id: clienteId, ativo: true }, select: { id: true } });
        if (!cliente) {
            throw new NotFoundException(`Cliente com ID ${clienteId} não encontrado.`);
        }
    }

    /**
     * Regra 1 com vários imóveis (ADRs 011 e 016): cada imóvel aparece uma vez, está vinculado ao cliente
     * e tem ao menos um tipo de serviço existente. Devolve os imóveis com os tipos sem repetição.
     */
    private async validarImoveis(clienteId: number, imoveis: { imovelId: number; tiposServicoIds: number[] }[]) {
        if (!imoveis.length) {
            throw new BadRequestException('Informe ao menos um imóvel do contrato.');
        }
        if (new Set(imoveis.map(i => i.imovelId)).size !== imoveis.length) {
            throw new BadRequestException('Cada imóvel entra uma vez no contrato.');
        }
        for (const imovel of imoveis) {
            await validarImovelDoCliente(this.prisma, imovel.imovelId, clienteId);
            if (!imovel.tiposServicoIds.length) {
                throw new BadRequestException(`Marque ao menos um tipo de serviço para o imóvel ${imovel.imovelId}.`);
            }
        }
        const normalizados = imoveis.map(i => ({ imovelId: i.imovelId, tiposServicoIds: unicos(i.tiposServicoIds) }));
        await this.validarTipos(normalizados.flatMap(i => i.tiposServicoIds));
        return normalizados;
    }

    /** O briefing de origem está ativo e é do mesmo cliente do contrato (ADR 016) */
    private async validarBriefing(briefingId: number, clienteId: number) {
        const briefing = await this.prisma.briefing.findFirst({ where: { id: briefingId, ativo: true }, select: { clienteId: true } });
        if (!briefing) {
            throw new NotFoundException(`Briefing com ID ${briefingId} não encontrado.`);
        }
        if (briefing.clienteId !== clienteId) {
            throw new BadRequestException('O briefing não é do cliente do contrato.');
        }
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

/** Imóveis e tipos numa chave comparável: a ordem dos imóveis conta, a dos tipos não */
const chaveDosImoveis = (imoveis: { imovelId: number; tiposServicoIds: number[] }[]) =>
    imoveis.map(i => `${i.imovelId}:${unicos(i.tiposServicoIds).sort((a, b) => a - b).join(',')}`).join('|');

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
