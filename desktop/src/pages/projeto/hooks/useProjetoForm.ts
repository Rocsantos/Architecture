import { useCallback, useEffect, useState } from 'react';
import { projetoAtualizar, projetoBuscarPorId } from '../../../services/projetos.service';
import { ProjetoForm, validarProjeto } from '../projeto.form';

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Edição do projeto: título e observação. O projeto nasce na assinatura do contrato (ADR 013). */
export function useProjetoForm(projetoId: number, onSalvo: (id: number) => void) {
    const [form, setForm] = useState<ProjetoForm>({ titulo: '', observacao: '' });
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            const projeto = await projetoBuscarPorId(projetoId);
            setForm({ titulo: projeto.titulo, observacao: projeto.observacao ?? '' });
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [projetoId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const alterar = (campo: keyof ProjetoForm, valor: string) => setForm(atual => ({ ...atual, [campo]: valor }));

    const submit = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarProjeto(form);
        if (invalido) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const salvo = await projetoAtualizar(projetoId, { titulo: form.titulo.trim(), observacao: form.observacao.trim() || null });
            onSalvo(salvo.id);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    return { form, carregando, erroCarregamento, recarregar: carregar, salvando, erro, fecharErro: () => setErro(null), alterar, submit };
}
