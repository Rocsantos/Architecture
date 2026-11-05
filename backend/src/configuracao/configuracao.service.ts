import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service.js';

export class IConfiguracaoValor {
    @ApiProperty({ description: 'Novo valor da configuração', example: String.raw`\\servidor\projetos\Clientes` })
    @IsString()
    @MaxLength(1024)
    valor!: string;
}

/** Chaves conhecidas e seus valores padrão (usados enquanto não houver registro no banco) */
export const CONFIGURACOES_PADRAO = {
    CAMINHO_DOCUMENTOS: process.env.CAMINHO_DOCUMENTOS ?? String.raw`\\Ryzen-7-1700\solution\.vital\Clientes`,
} as const;

export type ChaveConfiguracao = keyof typeof CONFIGURACOES_PADRAO;

@Injectable()
export class ConfiguracaoService {
    constructor(private readonly prisma: PrismaService) { }

    private validarChave(chave: string): asserts chave is ChaveConfiguracao {
        if (!(chave in CONFIGURACOES_PADRAO)) {
            throw new NotFoundException(`Configuração "${chave}" não existe.`);
        }
    }

    async configuracaoBuscarTodas() {
        const registros = await this.prisma.configuracao.findMany();
        return (Object.keys(CONFIGURACOES_PADRAO) as ChaveConfiguracao[]).map(chave => {
            const registro = registros.find(r => r.chave === chave);
            return registro ?? { chave, valor: CONFIGURACOES_PADRAO[chave], atualizadoEm: null, atualizadoPor: null };
        });
    }

    async configuracaoBuscarPorChave(chave: string) {
        this.validarChave(chave);
        const registro = await this.prisma.configuracao.findUnique({ where: { chave } });
        return registro ?? { chave, valor: CONFIGURACOES_PADRAO[chave], atualizadoEm: null, atualizadoPor: null };
    }

    async configuracaoAtualizar(chave: string, valor: string | undefined, usuarioId: string) {
        this.validarChave(chave);

        const valorLimpo = valor?.trim();
        if (!valorLimpo) {
            throw new BadRequestException('O valor da configuração não pode ser vazio.');
        }
        if (valorLimpo.length > 1024) {
            throw new BadRequestException('O valor da configuração excede 1024 caracteres.');
        }

        return this.prisma.configuracao.upsert({
            where: { chave },
            update: { valor: valorLimpo, atualizadoPor: usuarioId },
            create: { chave, valor: valorLimpo, atualizadoPor: usuarioId },
        });
    }
}
