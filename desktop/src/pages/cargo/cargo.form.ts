import type { IPermissao } from '../../services/auth.service';
import type { CargoPayload, CargoResponse } from '../../services/cargos.service';
import type { Acao } from '../../services/permissoes.service';

/** Ações marcadas, por ID da permissão no catálogo */
export type ChecklistForm = Record<number, Record<Acao, boolean>>;

export interface CargoForm {
    nome: string;
    descricao: string;
    checklist: ChecklistForm;
}

const checklistVazio = (catalogo: IPermissao[]): ChecklistForm =>
    Object.fromEntries(catalogo.map(({ id }) => [
        id,
        { ver: false, criar: false, editar: false, excluir: false },
    ]));

export const formInicial = (catalogo: IPermissao[] = []): CargoForm => ({
    nome: '',
    descricao: '',
    checklist: checklistVazio(catalogo),
});

export const formDoCargo = (cargo: CargoResponse, catalogo: IPermissao[]): CargoForm => {
    const checklist = checklistVazio(catalogo);
    for (const { permissaoId, ver, criar, editar, excluir } of cargo.permissoes ?? []) {
        if (checklist[permissaoId]) checklist[permissaoId] = { ver, criar, editar, excluir };
    }
    return { nome: cargo.nome, descricao: cargo.descricao ?? '', checklist };
};

export const validarCargo = (form: CargoForm): string | null =>
    form.nome.trim() ? null : 'Informe o nome do cargo.';

export const paraPayload = (form: CargoForm): CargoPayload => ({
    nome: form.nome.trim(),
    descricao: form.descricao.trim() || null,
    permissoes: Object.entries(form.checklist).map(([permissaoId, acoes]) => ({
        permissaoId: Number(permissaoId),
        ...acoes,
    })),
});
