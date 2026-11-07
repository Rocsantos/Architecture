import type { UsuarioPayload, UsuarioResponse } from '../../services/usuarios.service';

export interface UsuarioForm {
    username: string;
    email: string;
    password: string;
    /** ID do cargo como texto do select; vazio significa "sem cargo" */
    cargoId: string;
}

const TAMANHO_MINIMO_SENHA = 8;

export const formInicial = (): UsuarioForm => ({ username: '', email: '', password: '', cargoId: '' });

export const formDoUsuario = (usuario: UsuarioResponse): UsuarioForm => ({
    username: usuario.username,
    email: usuario.email,
    password: '',
    cargoId: usuario.cargoId === null ? '' : String(usuario.cargoId),
});

export const validarUsuario = (form: UsuarioForm, modoEdicao: boolean): string | null => {
    if (!form.username.trim()) return 'Informe o nome de usuário.';
    if (!form.email.trim()) return 'Informe o e-mail.';
    if (!modoEdicao && !form.password) return 'Informe a senha.';
    if (form.password && form.password.length < TAMANHO_MINIMO_SENHA) {
        return `A senha precisa ter ao menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
    }
    return null;
};

/** Sem permissão para ver cargos, o campo não aparece e o cargo fica de fora do payload. */
export const paraPayload = (form: UsuarioForm, incluirCargo: boolean): UsuarioPayload => ({
    username: form.username.trim(),
    email: form.email.trim(),
    ...(form.password && { password: form.password }),
    ...(incluirCargo && { cargoId: form.cargoId ? Number(form.cargoId) : null }),
});
