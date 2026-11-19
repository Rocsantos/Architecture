import { BadRequestException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, Min, ValidateNested } from 'class-validator';

/**
 * Formato comum do fluxograma (ADR 013): no template do tipo de serviço (etapas) e na linha do tempo
 * do projeto. As fases são as colunas, e a ordem é a posição do card dentro da coluna.
 */
export class IPosicaoFluxo {
    @ApiProperty({ description: 'ID do card (etapa do template ou item da linha do tempo)', example: 4 })
    @IsInt()
    id!: number;

    @ApiProperty({ description: 'Fase (coluna) do card', example: 2 })
    @IsInt()
    faseId!: number;

    @ApiProperty({ description: 'Posição do card na coluna, de cima para baixo', example: 1 })
    @IsInt()
    @Min(0)
    ordem!: number;
}

export class IConexaoFluxo {
    @ApiProperty({ description: 'Card de onde a seta sai', example: 4 })
    @IsInt()
    origemId!: number;

    @ApiProperty({ description: 'Card aonde a seta chega', example: 7 })
    @IsInt()
    destinoId!: number;
}

export class IFluxo {
    @ApiProperty({ description: 'Posição de cada card mostrado no editor', type: () => [IPosicaoFluxo] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IPosicaoFluxo)
    posicoes!: IPosicaoFluxo[];

    @ApiProperty({ description: 'Todas as setas entre os cards enviados. Substituem as que existiam entre eles', type: () => [IConexaoFluxo] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IConexaoFluxo)
    conexoes!: IConexaoFluxo[];
}

/**
 * Confere o fluxo enviado: cada card uma vez e setas só entre os cards enviados, sem seta para si mesmo.
 * Devolve as setas sem repetição.
 */
export function validarFluxo(fluxo: IFluxo): IConexaoFluxo[] {
    const ids = new Set(fluxo.posicoes.map(p => p.id));
    if (ids.size !== fluxo.posicoes.length) {
        throw new BadRequestException('Cada card aparece uma vez nas posições.');
    }
    const vistas = new Map<string, IConexaoFluxo>();
    for (const conexao of fluxo.conexoes) {
        if (conexao.origemId === conexao.destinoId) {
            throw new BadRequestException('Uma seta não pode sair e chegar no mesmo card.');
        }
        if (!ids.has(conexao.origemId) || !ids.has(conexao.destinoId)) {
            throw new BadRequestException('As setas ligam só cards enviados nas posições.');
        }
        vistas.set(`${conexao.origemId}-${conexao.destinoId}`, conexao);
    }
    return [...vistas.values()];
}
