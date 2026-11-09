import { useCallback, useEffect, useState } from 'react';
import { ITipoServicoResumo, tiposServicoListar } from '../../../services/catalogos.service';
import {
    CampoMesclagem,
    modeloContratoAtualizar,
    modeloContratoBuscarCampos,
    modeloContratoBuscarPorId,
    modeloContratoCadastrar,
} from '../../../services/modelosContrato.service';
import { formDoModelo, formInicial, ModeloContratoForm, paraPayload, validarModelo } from '../modeloContrato.form';

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Estado do formulário de modelo. `id` nulo cadastra; com id, carrega e edita. */
export function useModeloContratoForm(id: number | null, onSalvo: () => void) {
    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [campos, setCampos] = useState<CampoMesclagem[]>([]);
    const [form, setForm] = useState<ModeloContratoForm>(formInicial);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            const [listaTipos, listaCampos, modelo] = await Promise.all([
                tiposServicoListar(),
                modeloContratoBuscarCampos(),
                id === null ? Promise.resolve(null) : modeloContratoBuscarPorId(id),
            ]);
            setTipos(listaTipos);
            setCampos(listaCampos);
            setForm(modelo ? formDoModelo(modelo) : formInicial());
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [id]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const alterar = <K extends keyof ModeloContratoForm>(campo: K, valor: ModeloContratoForm[K]) =>
        setForm(atual => ({ ...atual, [campo]: valor }));

    const submit = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarModelo(form);
        if (invalido) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const payload = paraPayload(form);
            await (id === null ? modeloContratoCadastrar(payload) : modeloContratoAtualizar(id, payload));
            onSalvo();
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    return {
        tipos, campos, form, carregando, erroCarregamento, recarregar: carregar, salvando, erro,
        fecharErro: () => setErro(null), alterar, submit,
    };
}
