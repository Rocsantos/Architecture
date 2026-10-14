export interface IPessoaFisica {
    id: string;
    cpf: string;
    nome: string;
    dataNascimento: Date;
    estadoCivilId?: number;
    estadoCivilDesc?: string;
    criadoEm?: Date;
    atualizadoEm?: Date;
    rg?: RG;
}

export interface RG {
    pfId: string;
    rg: string;
    uf: string;
    orgao: string;
    dataEmissao: Date;
}

export interface EstadoCivil {
    id: number;
    desc: string;
}
