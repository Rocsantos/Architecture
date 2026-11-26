import type { IUser } from './auth.service';

// Espelho de `backend/src/auth/permissao.guard.ts`. Aqui só se escondem ações: a regra final é do backend.
// Nome e descrição de cada entidade vêm do catálogo do backend (`GET /cargo/permissoes`).

export type Entidade =
    | 'CLIENTE'
    | 'LEAD'
    | 'OS'
    | 'DOCUMENTO'
    | 'TIPO_SERVICO'
    | 'SITUACAO'
    | 'USUARIO'
    | 'CARGO'
    | 'CONFIGURACAO'
    | 'CONTRATO'
    | 'MODELO_CONTRATO'
    | 'PROJETO'
    | 'TAG'
    | 'BRIEFING'
    | 'MODELO_BRIEFING';

export type Acao = 'ver' | 'criar' | 'editar' | 'excluir';

export const CARGO_ADMIN = 'ADMIN';

export const ACOES: { chave: Acao; rotulo: string }[] = [
    { chave: 'ver', rotulo: 'Ver' },
    { chave: 'criar', rotulo: 'Criar' },
    { chave: 'editar', rotulo: 'Editar' },
    { chave: 'excluir', rotulo: 'Excluir' },
];

/** Entidades que não controlam todas as ações: a consulta delas é aberta a quem está logado. */
const ACOES_LIMITADAS: Record<string, Acao[]> = {
    TIPO_SERVICO: ['criar', 'editar', 'excluir'],
    SITUACAO: ['criar', 'editar', 'excluir'],
    CONFIGURACAO: ['editar'],
    MODELO_CONTRATO: ['criar', 'editar', 'excluir'],
    TAG: ['criar', 'editar', 'excluir'],
    MODELO_BRIEFING: ['criar', 'editar', 'excluir'],
};

/** Ações que aparecem marcáveis na linha da entidade no checklist */
export const acoesDaEntidade = (entidade: string): Acao[] =>
    ACOES_LIMITADAS[entidade] ?? ACOES.map(a => a.chave);

/** Indica se o cargo do usuário permite a ação na entidade. O cargo ADMIN pode tudo. */
export function pode(user: IUser | null | undefined, entidade: Entidade, acao: Acao): boolean {
    const cargo = user?.cargo;
    if (!cargo) return false;
    if (cargo.nome === CARGO_ADMIN) return true;
    const linha = cargo.permissoes?.find(p => p.permissao?.entidade === entidade);
    return Boolean(linha?.[acao]);
}
