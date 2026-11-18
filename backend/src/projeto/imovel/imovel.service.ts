import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
    IsArray, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { validarMeioContato } from '../../pessoas/meioContato.js';
import { IPessoaFisica, salvarPessoaFisica } from '../../pessoas/pessoaFisica/pessoaFisica.service.js';
import { IPessoaJuridica, salvarPessoaJuridica } from '../../pessoas/pessoaJuridica/pessoaJuridica.service.js';

/** Maior valor de `DECIMAL(10, 2)` */
const AREA_MAXIMA = 99999999.99;

export class IImovel {
    @ApiProperty({ description: 'Tipo do imóvel. Lista em GET /imovel/tipos', example: 1 })
    @IsInt()
    tipoImovelId!: number;

    @ApiProperty({ description: 'CEP (8 dígitos numéricos)', example: '01310100' })
    @IsString()
    @Matches(/^\d{8}$/, { message: 'cep deve conter 8 dígitos numéricos' })
    cep!: string;

    @ApiProperty({ description: 'Sigla da UF', example: 'SP' })
    @IsString()
    @Length(2, 2)
    estado!: string;

    @ApiProperty({ description: 'Cidade', example: 'São Paulo' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    cidade!: string;

    @ApiProperty({ description: 'Bairro', example: 'Bela Vista' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    bairro!: string;

    @ApiProperty({ description: 'Logradouro (rua, avenida, quadra)', example: 'Avenida Paulista' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    logradouro!: string;

    @ApiProperty({ description: 'Número predial ou S/N', example: '1000' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(10)
    numero!: string;

    @ApiPropertyOptional({ description: 'Complemento', example: 'Apto 12', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    complemento?: string | null;

    @ApiPropertyOptional({ description: 'Área total em m²', example: 250.5, nullable: true })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @Max(AREA_MAXIMA)
    areaTotal?: number | null;

    @ApiPropertyOptional({ description: 'Área útil em m²', example: 180, nullable: true })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @Max(AREA_MAXIMA)
    areaUtil?: number | null;

    @ApiPropertyOptional({
        description: 'Proprietário: pessoa física já cadastrada, como a do próprio cliente. Ignorado se `proprietarioPf` vier preenchido. ' +
            'Informar qualquer campo de proprietário substitui o atual; todos `null` removem o proprietário',
        example: 3,
        nullable: true,
    })
    @IsOptional()
    @IsInt()
    proprietarioPfId?: number | null;

    @ApiPropertyOptional({
        description: 'Proprietário pessoa física que não é o cliente. Se o CPF já existe, usa a pessoa cadastrada e atualiza os dados',
        type: () => IPessoaFisica,
    })
    @IsOptional()
    @ValidateNested()
    @Type(() => IPessoaFisica)
    proprietarioPf?: IPessoaFisica;

    @ApiPropertyOptional({
        description: 'Proprietário: empresa já cadastrada, como uma do próprio cliente. Ignorado se `proprietarioPj` vier preenchido',
        example: 2,
        nullable: true,
    })
    @IsOptional()
    @IsInt()
    proprietarioPjId?: number | null;

    @ApiPropertyOptional({
        description: 'Proprietário empresa que não é do cliente. Se o CNPJ já existe, usa a empresa cadastrada e atualiza os dados',
        type: () => IPessoaJuridica,
    })
    @IsOptional()
    @ValidateNested()
    @Type(() => IPessoaJuridica)
    proprietarioPj?: IPessoaJuridica;

    @ApiPropertyOptional({ description: 'Canal para falar com o proprietário. Lista em GET /lead/meios-contato', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    proprietarioMeioContatoId?: number | null;

    @ApiPropertyOptional({ description: 'Número, e-mail ou perfil do proprietário no canal', example: '11987654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    proprietarioContato?: string | null;

    @ApiProperty({ description: 'Clientes do imóvel, ao menos um. Depois do cadastro, use as rotas de vínculo', type: [Number], example: [1] })
    @IsArray()
    @IsInt({ each: true })
    clienteIds!: number[];
}

/** Na edição os clientes não mudam: vínculos têm rotas próprias */
export class IImovelParcial extends PartialType(OmitType(IImovel, ['clienteIds'] as const)) { }

export interface IImovelFiltro {
    /** Procura no logradouro, número, complemento, bairro, cidade e CEP */
    busca?: string;
    /** Só os imóveis vinculados a este cliente */
    clienteId?: number;
}

/** Imóvel nas telas de cliente, contrato, projeto e OS */
export const IMOVEL_RESUMO = { include: { tipo: true } } satisfies Prisma.ImovelDefaultArgs;

/** Nome do cliente no vínculo: o da PF ou, sem ela, o da primeira empresa (como `CLIENTE_RESUMO`) */
const CLIENTE_DO_IMOVEL = {
    select: {
        id: true,
        email: true,
        pf: { select: { id: true, nome: true } },
        pessoasJuridicas: { orderBy: { pjId: 'asc' }, take: 1, select: { pj: { select: { id: true, razaoSocial: true } } } },
    },
} satisfies Prisma.ClienteDefaultArgs;

const INCLUDE_LISTA = {
    tipo: true,
    proprietarioPf: { select: { id: true, nome: true, cpf: true } },
    proprietarioPj: { select: { id: true, razaoSocial: true, cnpj: true } },
    proprietarioMeioContato: true,
    clientes: { orderBy: { clienteId: 'asc' }, include: { cliente: CLIENTE_DO_IMOVEL } },
} satisfies Prisma.ImovelInclude;

const INCLUDE_IMOVEL = {
    ...INCLUDE_LISTA,
    proprietarioPf: { include: { rg: true, estadocivil: true, meioContato: true } },
    proprietarioPj: { include: { meioContato: true } },
    documentos: { include: { documento: true }, orderBy: { documentoId: 'asc' } },
} satisfies Prisma.ImovelInclude;

/** Campos do próprio imóvel no formato do Prisma. Só entra o que veio no DTO; os obrigatórios ignoram `null`. */
function camposImovel(data: IImovelParcial) {
    return {
        ...(data.tipoImovelId != null && { tipoImovelId: data.tipoImovelId }),
        ...(data.cep != null && { cep: data.cep }),
        ...(data.estado != null && { estado: data.estado.toUpperCase() }),
        ...(data.cidade != null && { cidade: data.cidade.trim() }),
        ...(data.bairro != null && { bairro: data.bairro.trim() }),
        ...(data.logradouro != null && { logradouro: data.logradouro.trim() }),
        ...(data.numero != null && { numero: data.numero.trim() }),
        ...(data.complemento !== undefined && { complemento: data.complemento?.trim() || null }),
        ...(data.areaTotal !== undefined && { areaTotal: data.areaTotal }),
        ...(data.areaUtil !== undefined && { areaUtil: data.areaUtil }),
        ...(data.proprietarioMeioContatoId !== undefined && { proprietarioMeioContatoId: data.proprietarioMeioContatoId }),
        ...(data.proprietarioContato !== undefined && { proprietarioContato: data.proprietarioContato?.trim() || null }),
    };
}

/**
 * Grava o proprietário dentro da transação e devolve os dois ids, um deles nulo.
 * Pessoa ou empresa nova é procurada pelo CPF ou CNPJ: atualiza a que existe ou cria.
 * Sem nenhum campo de proprietário no DTO, devolve `undefined` e o proprietário atual fica.
 */
async function salvarProprietario(tx: Prisma.TransactionClient, data: IImovelParcial) {
    const { proprietarioPf, proprietarioPfId, proprietarioPj, proprietarioPjId } = data;
    if ([proprietarioPf, proprietarioPfId, proprietarioPj, proprietarioPjId].every(campo => campo === undefined)) {
        return undefined;
    }
    if ((proprietarioPf || proprietarioPfId) && (proprietarioPj || proprietarioPjId)) {
        throw new BadRequestException('O proprietário é uma pessoa física ou uma empresa, não os dois.');
    }

    let pfId: number | null = null;
    if (proprietarioPf) {
        pfId = await salvarPessoaFisica(tx, proprietarioPf);
    } else if (proprietarioPfId) {
        if (!(await tx.pessoaFisica.findUnique({ where: { id: proprietarioPfId }, select: { id: true } }))) {
            throw new NotFoundException(`Proprietário (pessoa física) com ID ${proprietarioPfId} não encontrado.`);
        }
        pfId = proprietarioPfId;
    }

    let pjId: number | null = null;
    if (proprietarioPj) {
        const existente = await tx.pessoaJuridica.findUnique({ where: { cnpj: proprietarioPj.cnpj }, select: { id: true } });
        pjId = await salvarPessoaJuridica(tx, proprietarioPj, existente?.id);
    } else if (proprietarioPjId) {
        if (!(await tx.pessoaJuridica.findUnique({ where: { id: proprietarioPjId }, select: { id: true } }))) {
            throw new NotFoundException(`Proprietário (empresa) com ID ${proprietarioPjId} não encontrado.`);
        }
        pjId = proprietarioPjId;
    }

    return { proprietarioPfId: pfId, proprietarioPjId: pjId };
}

@Injectable()
export class ImovelService {
    constructor(private readonly prisma: PrismaService) { }

    async imovelBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IImovelFiltro = {}) {
        try {
            const busca = filtros.busca?.trim();
            const digitos = busca?.replace(/\D/g, '');
            const where: Prisma.ImovelWhereInput = {
                ativo: true,
                ...(filtros.clienteId && { clientes: { some: { clienteId: filtros.clienteId } } }),
                ...(busca && {
                    OR: [
                        { logradouro: { contains: busca } },
                        { numero: { contains: busca } },
                        { complemento: { contains: busca } },
                        { bairro: { contains: busca } },
                        { cidade: { contains: busca } },
                        ...(digitos ? [{ cep: { contains: digitos } }] : []),
                    ],
                }),
            };
            const [total, imoveis] = await Promise.all([
                this.prisma.imovel.count({ where }),
                this.prisma.imovel.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ cidade: 'asc' }, { logradouro: 'asc' }, { numero: 'asc' }, { id: 'asc' }],
                    include: INCLUDE_LISTA,
                }),
            ]);
            return { total, pagina, tamanho, imoveis };
        } catch (erro) {
            throw erro;
        }
    }

    async imovelBuscarPorId(id: number) {
        try {
            const imovel = await this.prisma.imovel.findFirst({ where: { id, ativo: true }, include: INCLUDE_IMOVEL });
            if (!imovel) {
                throw new NotFoundException(`Imóvel com ID ${id} não encontrado.`);
            }
            return imovel;
        } catch (erro) {
            throw erro;
        }
    }

    /** Lista auxiliar do formulário: tipos da tabela de apoio, populada no seed */
    async imovelBuscarTipos() {
        try {
            return await this.prisma.tipoImovel.findMany({ orderBy: { id: 'asc' } });
        } catch (erro) {
            throw erro;
        }
    }

    /** Imóvel, proprietário e vínculos com os clientes numa transação */
    async imovelCadastrar(data: IImovel) {
        try {
            const clienteIds = [...new Set(data.clienteIds)];
            if (clienteIds.length === 0) {
                throw new BadRequestException('Informe ao menos um cliente do imóvel.');
            }
            await this.validarClientes(clienteIds);
            await this.validarTipo(data.tipoImovelId);
            await validarMeioContato(this.prisma, data.proprietarioMeioContatoId);

            return await this.prisma.$transaction(async (tx) => {
                const proprietario = await salvarProprietario(tx, data);
                const { id } = await tx.imovel.create({
                    data: {
                        // Os obrigatórios repetidos aqui só para o TypeScript: `camposImovel` já os traz
                        ...camposImovel(data),
                        cep: data.cep,
                        estado: data.estado.toUpperCase(),
                        cidade: data.cidade.trim(),
                        bairro: data.bairro.trim(),
                        logradouro: data.logradouro.trim(),
                        numero: data.numero.trim(),
                        ...proprietario,
                        clientes: { create: clienteIds.map(clienteId => ({ clienteId })) },
                    },
                    select: { id: true },
                });
                return tx.imovel.findUniqueOrThrow({ where: { id }, include: INCLUDE_IMOVEL });
            });
        } catch (erro) {
            throw erro;
        }
    }

    async imovelAtualizar(id: number, data: IImovelParcial) {
        try {
            await this.imovelBuscarPorId(id);
            if (data.tipoImovelId != null) await this.validarTipo(data.tipoImovelId);
            await validarMeioContato(this.prisma, data.proprietarioMeioContatoId);

            return await this.prisma.$transaction(async (tx) => {
                const proprietario = await salvarProprietario(tx, data);
                return tx.imovel.update({
                    where: { id },
                    data: { ...camposImovel(data), ...proprietario },
                    include: INCLUDE_IMOVEL,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o imóvel. Contratos e OS que já apontam para ele não mudam. */
    async imovelDeletar(id: number) {
        try {
            await this.imovelBuscarPorId(id);
            await this.prisma.imovel.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    /** Liga um imóvel já cadastrado a mais um cliente. Repetir o vínculo não muda nada. */
    async imovelVincularCliente(id: number, clienteId: number) {
        try {
            await this.imovelBuscarPorId(id);
            await this.validarClientes([clienteId]);
            await this.prisma.clienteImovel.createMany({ data: [{ clienteId, imovelId: id }], skipDuplicates: true });
            return await this.imovelBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Desfaz o vínculo do imóvel com o cliente. O imóvel continua cadastrado, e contratos
     * e OS antigos continuam apontando para ele; só contratos novos passam pela regra 1.
     */
    async imovelDesvincularCliente(id: number, clienteId: number) {
        try {
            const { count } = await this.prisma.clienteImovel.deleteMany({ where: { imovelId: id, clienteId } });
            if (count === 0) {
                throw new NotFoundException(`O imóvel #${id} não está vinculado ao cliente #${clienteId}.`);
            }
            return { id, clienteId };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarClientes(clienteIds: number[]) {
        const ativos = await this.prisma.cliente.findMany({ where: { id: { in: clienteIds }, ativo: true }, select: { id: true } });
        const faltando = clienteIds.filter(id => !ativos.some(c => c.id === id));
        if (faltando.length) {
            throw new NotFoundException(`Cliente com ID ${faltando.join(', ')} não encontrado.`);
        }
    }

    private async validarTipo(tipoImovelId: number) {
        if (!(await this.prisma.tipoImovel.findUnique({ where: { id: tipoImovelId }, select: { id: true } }))) {
            throw new NotFoundException(`Tipo de imóvel com ID ${tipoImovelId} não encontrado.`);
        }
    }
}

/** Regra 1 com o vínculo N:N: o imóvel está ativo e ligado ao cliente. Usada por contrato e OS. */
export async function validarImovelDoCliente(tx: Prisma.TransactionClient, imovelId: number, clienteId: number) {
    const imovel = await tx.imovel.findFirst({
        where: { id: imovelId, ativo: true },
        select: { clientes: { where: { clienteId }, select: { clienteId: true } } },
    });
    if (!imovel) {
        throw new NotFoundException(`Imóvel com ID ${imovelId} não encontrado ou inativo.`);
    }
    if (imovel.clientes.length === 0) {
        throw new BadRequestException('O imóvel não está vinculado ao cliente.');
    }
}
