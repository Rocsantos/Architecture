export interface IUsuario {
    id: string;
    email: string;
    username: string;
    permissaoId?: number;
    permissao?: Permissao;
    equipeId?: number;
    equipe?: Equipe;
    criadoEm: Date;
    atualizadoEm?: Date;
}

export interface Permissao {
    id: number;
    nome: string;
    descricao: string;
}

export interface Equipe {
    id: number;
    nome: string;
    descricao: string;
    adminId: string;
    admin?: IUsuario;
}
