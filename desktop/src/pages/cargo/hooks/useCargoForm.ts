import { useCallback, useEffect, useState } from 'react';
import type { IPermissao } from '../../../services/auth.service';
import { cargoAtualizar, cargoBuscarPorId, cargoCadastrar, permissoesListar } from '../../../services/cargos.service';
import type { Acao } from '../../../services/permissoes.service';
import { CargoForm, formDoCargo, formInicial, paraPayload, validarCargo } from '../cargo.form';

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Estado do formulário de cargo. `id` nulo cadastra; com id, carrega e edita. */
export function useCargoForm(id: number | null, onSalvo: () => void) {
    const [catalogo, setCatalogo] = useState<IPermissao[]>([]);
    const [form, setForm] = useState<CargoForm>(() => formInicial());
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            const lista = await permissoesListar();
            setCatalogo(lista);
            setForm(id === null ? formInicial(lista) : formDoCargo(await cargoBuscarPorId(id), lista));
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [id]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const alterarCampo = (campo: 'nome' | 'descricao', valor: string) =>
        setForm(atual => ({ ...atual, [campo]: valor }));

    const alternarAcao = (permissaoId: number, acao: Acao) =>
        setForm(atual => ({
            ...atual,
            checklist: {
                ...atual.checklist,
                [permissaoId]: { ...atual.checklist[permissaoId], [acao]: !atual.checklist[permissaoId][acao] },
            },
        }));

    const submit = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarCargo(form);
        if (invalido) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const payload = paraPayload(form);
            await (id === null ? cargoCadastrar(payload) : cargoAtualizar(id, payload));
            onSalvo();
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    return {
        catalogo, form, carregando, erroCarregamento, recarregar: carregar, salvando, erro, fecharErro: () => setErro(null),
        alterarCampo, alternarAcao, submit,
    };
}
