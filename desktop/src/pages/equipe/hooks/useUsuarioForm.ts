import { useCallback, useEffect, useState } from 'react';
import { cargoBuscarTodos, CargoResponse } from '../../../services/cargos.service';
import { usuarioAtualizar, usuarioBuscarPorId, usuarioCadastrar } from '../../../services/usuarios.service';
import { formDoUsuario, formInicial, paraPayload, UsuarioForm, validarUsuario } from '../usuario.form';

const LIMITE_CARGOS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Estado do formulário de usuário. `id` nulo cadastra; com id, carrega e edita. */
export function useUsuarioForm(id: string | null, podeEscolherCargo: boolean, onSalvo: () => void) {
    const [form, setForm] = useState<UsuarioForm>(formInicial);
    const [cargos, setCargos] = useState<CargoResponse[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            const [lista, usuario] = await Promise.all([
                podeEscolherCargo ? cargoBuscarTodos(1, LIMITE_CARGOS) : Promise.resolve(null),
                id === null ? Promise.resolve(null) : usuarioBuscarPorId(id),
            ]);
            setCargos(lista?.cargos ?? []);
            if (usuario) setForm(formDoUsuario(usuario));
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [id, podeEscolherCargo]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const alterarCampo = (campo: keyof UsuarioForm, valor: string) =>
        setForm(atual => ({ ...atual, [campo]: valor }));

    const submit = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarUsuario(form, id !== null);
        if (invalido) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const payload = paraPayload(form, podeEscolherCargo);
            await (id === null ? usuarioCadastrar(payload) : usuarioAtualizar(id, payload));
            onSalvo();
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    return {
        form, cargos, carregando, erroCarregamento, recarregar: carregar, salvando, erro, fecharErro: () => setErro(null),
        alterarCampo, submit,
    };
}
