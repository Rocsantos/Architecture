import { BadRequestException } from '@nestjs/common';

/** Códigos de `TipoCampoBriefing`, populada no seed (ADR 016) */
export const TIPO_CAMPO = {
    /** Título de seção: só organiza o formulário, sem resposta */
    TITULO: 'TITULO',
    TEXTO_CURTO: 'TEXTO_CURTO',
    TEXTO_LONGO: 'TEXTO_LONGO',
    NUMERO: 'NUMERO',
    DATA: 'DATA',
    SIM_NAO: 'SIM_NAO',
    /** Uma opção da lista */
    SELECAO: 'SELECAO',
    /** Várias opções da lista, cada uma com quantidade se `comQuantidade` */
    CHECKLIST: 'CHECKLIST',
    /** Grupo repetível com botão "adicionar": os campos de dentro se repetem a cada item */
    GRUPO: 'GRUPO',
    // Os tipos abaixo viram imóvel e tipos de serviço do contrato
    ENDERECO_IMOVEL: 'ENDERECO_IMOVEL',
    TIPO_IMOVEL: 'TIPO_IMOVEL',
    AREA_TOTAL: 'AREA_TOTAL',
    AREA_UTIL: 'AREA_UTIL',
    TIPOS_SERVICO: 'TIPOS_SERVICO',
} as const;

export type CodigoTipoCampo = (typeof TIPO_CAMPO)[keyof typeof TIPO_CAMPO];

/** Nome de cada tipo, para o seed e as mensagens */
export const NOMES_TIPO_CAMPO: Record<CodigoTipoCampo, string> = {
    TITULO: 'Título de seção',
    TEXTO_CURTO: 'Texto curto',
    TEXTO_LONGO: 'Texto longo',
    NUMERO: 'Número',
    DATA: 'Data',
    SIM_NAO: 'Sim ou não',
    SELECAO: 'Seleção (uma opção)',
    CHECKLIST: 'Checklist',
    GRUPO: 'Grupo repetível',
    ENDERECO_IMOVEL: 'Endereço do imóvel',
    TIPO_IMOVEL: 'Tipo de imóvel',
    AREA_TOTAL: 'Área total do imóvel (m²)',
    AREA_UTIL: 'Área útil do imóvel (m²)',
    TIPOS_SERVICO: 'Tipos de serviço',
};

/** Viram dados do cadastro: no máximo um de cada no formulário e em cada grupo */
export const TIPOS_DO_CADASTRO: CodigoTipoCampo[] = [
    TIPO_CAMPO.ENDERECO_IMOVEL, TIPO_CAMPO.TIPO_IMOVEL, TIPO_CAMPO.AREA_TOTAL, TIPO_CAMPO.AREA_UTIL, TIPO_CAMPO.TIPOS_SERVICO,
];

export const TIPOS_COM_OPCOES: CodigoTipoCampo[] = [TIPO_CAMPO.SELECAO, TIPO_CAMPO.CHECKLIST];

export const PADRAO_CHAVE = /^[a-z][a-zA-Z0-9_]*$/;
const LIMITE_OPCAO = 100;

/** Campo do modelo como chega na API: os campos de dentro só existem no grupo */
export interface CampoDeEntrada {
    tipo: string;
    rotulo: string;
    chave: string;
    ajuda?: string | null;
    obrigatorio?: boolean;
    comQuantidade?: boolean;
    opcoes?: string[] | null;
    campos?: CampoDeEntrada[];
}

/** Campo pronto para gravar: textos limpos e só as propriedades que valem para o tipo */
export interface CampoNormalizado {
    tipo: CodigoTipoCampo;
    rotulo: string;
    chave: string;
    ajuda: string | null;
    obrigatorio: boolean;
    comQuantidade: boolean;
    opcoes: string[] | null;
    campos: CampoNormalizado[];
}

const ehCodigo = (tipo: string): tipo is CodigoTipoCampo => tipo in TIPO_CAMPO;

/**
 * Confere a estrutura do formulário e devolve os campos normalizados (ADR 016):
 * chave única, grupo só no primeiro nível e com campos dentro, opções na seleção e no checklist,
 * no máximo um campo de cada tipo do cadastro por nível, e o endereço do imóvel acompanhado do tipo de imóvel.
 */
export function validarEstrutura(campos: CampoDeEntrada[]): CampoNormalizado[] {
    if (!campos.length) {
        throw new BadRequestException('O modelo precisa de ao menos um campo.');
    }
    const chaves = new Set<string>();

    const normalizar = (campo: CampoDeEntrada, dentroDoGrupo: boolean): CampoNormalizado => {
        const rotulo = campo.rotulo.trim();
        const chave = campo.chave.trim();
        if (!ehCodigo(campo.tipo)) {
            throw new BadRequestException(`Tipo de campo desconhecido: ${campo.tipo}.`);
        }
        if (!PADRAO_CHAVE.test(chave)) {
            throw new BadRequestException(
                `A chave "${chave}" do campo "${rotulo}" deve começar com letra minúscula e ter só letras, números e _.`,
            );
        }
        if (chaves.has(chave)) {
            throw new BadRequestException(`A chave "${chave}" se repete: cada campo precisa de uma chave própria.`);
        }
        chaves.add(chave);

        const tipo = campo.tipo;
        const filhos = campo.campos ?? [];
        if (tipo === TIPO_CAMPO.GRUPO) {
            if (dentroDoGrupo) throw new BadRequestException(`O grupo "${rotulo}" não pode ficar dentro de outro grupo.`);
            if (!filhos.length) throw new BadRequestException(`O grupo "${rotulo}" precisa de ao menos um campo dentro.`);
        } else if (filhos.length) {
            throw new BadRequestException(`Só o grupo tem campos dentro: "${rotulo}" é do tipo ${NOMES_TIPO_CAMPO[tipo]}.`);
        }

        let opcoes: string[] | null = null;
        if (TIPOS_COM_OPCOES.includes(tipo)) {
            opcoes = (campo.opcoes ?? []).map(o => o.trim()).filter(Boolean);
            if (!opcoes.length) throw new BadRequestException(`O campo "${rotulo}" precisa de ao menos uma opção.`);
            if (new Set(opcoes).size !== opcoes.length) throw new BadRequestException(`O campo "${rotulo}" tem opções repetidas.`);
            if (opcoes.some(o => o.length > LIMITE_OPCAO)) {
                throw new BadRequestException(`Cada opção do campo "${rotulo}" pode ter até ${LIMITE_OPCAO} caracteres.`);
            }
        }

        const normalizados = filhos.map(f => normalizar(f, true));
        if (tipo === TIPO_CAMPO.GRUPO) validarNivel(normalizados, `no grupo "${rotulo}"`);

        return {
            tipo,
            rotulo,
            chave,
            ajuda: campo.ajuda?.trim() || null,
            // Título não tem resposta para exigir
            obrigatorio: tipo !== TIPO_CAMPO.TITULO && Boolean(campo.obrigatorio),
            comQuantidade: tipo === TIPO_CAMPO.CHECKLIST && Boolean(campo.comQuantidade),
            opcoes,
            campos: normalizados,
        };
    };

    const normalizados = campos.map(c => normalizar(c, false));
    validarNivel(normalizados, 'fora dos grupos');
    return normalizados;
}

/** Num mesmo nível, cada tipo do cadastro aparece uma vez, e o endereço vem com o tipo de imóvel */
function validarNivel(campos: CampoNormalizado[], onde: string) {
    for (const tipo of TIPOS_DO_CADASTRO) {
        if (campos.filter(c => c.tipo === tipo).length > 1) {
            throw new BadRequestException(`Use no máximo um campo "${NOMES_TIPO_CAMPO[tipo]}" ${onde}.`);
        }
    }
    const temEndereco = campos.some(c => c.tipo === TIPO_CAMPO.ENDERECO_IMOVEL);
    if (temEndereco && !campos.some(c => c.tipo === TIPO_CAMPO.TIPO_IMOVEL)) {
        throw new BadRequestException(`O endereço do imóvel ${onde} precisa de um campo "Tipo de imóvel" ao lado: o imóvel novo exige o tipo.`);
    }
}
