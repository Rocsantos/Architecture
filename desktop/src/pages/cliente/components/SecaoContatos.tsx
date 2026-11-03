import React from 'react';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import { SecaoFormProps } from './SecaoCard';

export const SecaoContatos: React.FC<SecaoFormProps> = ({ form, onChange }) => (
    <SecaoCard
        titulo="📱 Contatos e Comunicação do Cliente"
        descricao="O e-mail é o identificador exclusivo do cliente no sistema para notificações e ordens de serviço."
    >
        <div className="form-grid">
            <CampoTexto
                label="E-mail Principal *" name="email" type="email" required
                placeholder="cliente@email.com"
                value={form.email} onChange={onChange}
            />
            <CampoTexto
                label="Celular / WhatsApp" name="celular" type="tel"
                placeholder="(00) 00000-0000"
                value={form.celular} onChange={onChange}
            />
            <CampoTexto
                label="Telefone Fixo Comercial" name="telefone" type="tel"
                placeholder="(00) 0000-0000"
                value={form.telefone} onChange={onChange}
            />
        </div>
    </SecaoCard>
);
