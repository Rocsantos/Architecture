import type { IPessoaFisica } from "../pessoaFisica/pessoaFisica.interface.js";

export interface IPessoaJuridica {
    id: string;
    cnpj: string;
    representanteId: string;
    representante?: IPessoaFisica;
    razaoSocial: string;
    nomeFantasia: string;
    inscricaoMunicipal: string;
    ramoAtividade: string;
    representanteCargo: string;
    criadoEm: Date;
    atualizadoEm?: Date;
}
