import type React from 'react';
import type { ClienteFormState } from '../cliente.form';
import type { TipoDocumento } from '../../../services/documentos.service';

/** Props comuns às seções do formulário de cliente */
export interface SecaoFormProps {
    form: ClienteFormState;
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
}

/** Renderiza o botão de anexo de um tipo de documento. `empresa` é a chave do cartão, nos documentos de PJ. */
export type RenderAnexo = (tipo: TipoDocumento, descricao: string, rotulo: string, empresa?: string) => React.ReactNode;
