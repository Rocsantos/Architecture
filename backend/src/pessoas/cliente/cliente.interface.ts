import type { IPessoaFisica } from "../pessoaFisica/pessoaFisica.interface.js";
import type { IPessoaJuridica } from "../pessoaJuridica/pessoaJuridica.interface.js";

export interface ICliente {
    id: number;
    pfId: string;
    pf?: IPessoaFisica;
    pjId?: string;
    pj?: IPessoaJuridica;
    email: string;
    celular: string;
    telefone?: string;
    criadoEm?: Date;
    atualizadoEm?: Date;
}
