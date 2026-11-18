import { Prisma } from '@prisma/client';
import { agruparTiposMarcados } from '../projeto/tipoServico/arvoreTipos.js';
import { formatarRg } from './mesclagem.js';

interface PessoaDoRetrato {
    nome: string;
    cpf: string;
    rg: { rg: string; orgao: string; uf: string } | null;
    estadocivil: { desc: string } | null;
}

/** O que o retrato lê do contrato, carregado com o include da mesclagem (ADR 012) */
export interface ContratoParaRetrato {
    cliente: {
        email: string | null;
        celular: string | null;
        telefone: string | null;
        pf: PessoaDoRetrato | null;
    };
    pj: {
        razaoSocial: string;
        cnpj: string;
        representanteCargo: string | null;
        representante: PessoaDoRetrato | null;
    } | null;
    imovel: {
        cep: string;
        estado: string;
        cidade: string;
        bairro: string;
        logradouro: string;
        numero: string;
        complemento: string | null;
        areaTotal: Prisma.Decimal | null;
        areaUtil: Prisma.Decimal | null;
        tipo: { nome: string } | null;
        proprietarioPf: { nome: string; cpf: string } | null;
        proprietarioPj: { razaoSocial: string; cnpj: string } | null;
        proprietarioMeioContato: { nome: string } | null;
        proprietarioContato: string | null;
    };
    tiposServico: { tipoServico: { id: number; titulo: string; descricao: string; referentes: { servicoPaiId: number }[] } }[];
}

/**
 * Dados do cadastro como estão no momento do selo: contratante, representante, imóvel, proprietário
 * e tipos de serviço na ordem da árvore. Gravado junto com a versão ou o aditivo, não muda depois.
 */
export function retratoDoContrato(contrato: ContratoParaRetrato): Prisma.RetratoContratoCreateInput {
    const { cliente, pj, imovel } = contrato;
    const pf = cliente.pf;
    const representante = pj?.representante ?? null;
    const arvore = agruparTiposMarcados(contrato.tiposServico.map(({ tipoServico: t }) => ({
        ...t,
        paisIds: t.referentes.map(r => r.servicoPaiId),
    })));

    return {
        // Contratante: a empresa, se o contrato é em nome dela, ou a pessoa física do cliente
        contratanteNome: pj?.razaoSocial ?? pf?.nome ?? '',
        contratanteDocumento: pj?.cnpj ?? pf?.cpf ?? '',
        contratanteRg: !pj && pf?.rg ? formatarRg(pf.rg) : null,
        contratanteEstadoCivil: !pj ? pf?.estadocivil?.desc ?? null : null,
        contratanteEmail: cliente.email,
        contratanteTelefone: cliente.celular || cliente.telefone || null,
        representanteNome: representante?.nome ?? null,
        representanteCpf: representante?.cpf ?? null,
        representanteRg: representante?.rg ? formatarRg(representante.rg) : null,
        representanteCargo: pj?.representanteCargo ?? null,
        imovelCep: imovel.cep,
        imovelEstado: imovel.estado,
        imovelCidade: imovel.cidade,
        imovelBairro: imovel.bairro,
        imovelLogradouro: imovel.logradouro,
        imovelNumero: imovel.numero,
        imovelComplemento: imovel.complemento,
        imovelTipo: imovel.tipo?.nome ?? null,
        imovelAreaTotal: imovel.areaTotal,
        imovelAreaUtil: imovel.areaUtil,
        proprietarioNome: imovel.proprietarioPf?.nome ?? imovel.proprietarioPj?.razaoSocial ?? null,
        proprietarioDocumento: imovel.proprietarioPf?.cpf ?? imovel.proprietarioPj?.cnpj ?? null,
        proprietarioMeioContato: imovel.proprietarioMeioContato?.nome ?? null,
        proprietarioContato: imovel.proprietarioContato,
        tiposServico: {
            create: arvore.map(({ tipo, pai }, ordem) => ({
                tipoServico: { connect: { id: tipo.id } },
                titulo: tipo.titulo,
                descricao: tipo.descricao,
                grupo: pai?.titulo ?? null,
                ordem,
            })),
        },
    };
}
