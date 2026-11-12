import type { LeadPayload, LeadResponse } from '../../services/leads.service';
import { diasEntre, hojeInputDate, paraInputDate, somarDias, somenteDigitos } from '../../utils/formatters';

export const LIMITE_NOME = 63;

export interface LeadForm {
    nome: string;
    email: string;
    celular: string;
    /** Valor do select: vazio até escolher */
    meioContatoId: string;
    /** AAAA-MM-DD */
    ultimoContatoEm: string;
}

export const formInicial = (): LeadForm => ({
    nome: '',
    email: '',
    celular: '',
    meioContatoId: '',
    ultimoContatoEm: hojeInputDate(),
});

export const formDoLead = (lead: LeadResponse): LeadForm => ({
    nome: lead.nome,
    email: lead.email ?? '',
    celular: lead.celular ?? '',
    meioContatoId: String(lead.meioContatoId),
    ultimoContatoEm: paraInputDate(lead.ultimoContatoEm),
});

/** Mesmas regras do backend: nome, canal e e-mail ou celular */
export function validarLead(form: LeadForm): string | null {
    if (!form.nome.trim()) return 'Informe o primeiro nome do lead.';
    if (!form.email.trim() && !somenteDigitos(form.celular)) return 'Informe o e-mail ou o celular do lead.';
    if (!form.meioContatoId) return 'Escolha por onde o lead entrou em contato.';
    if (!form.ultimoContatoEm) return 'Informe a data do último contato.';
    return null;
}

export const paraPayload = (form: LeadForm): LeadPayload => ({
    nome: form.nome.trim(),
    email: form.email.trim() || null,
    celular: somenteDigitos(form.celular) || null,
    meioContatoId: Number(form.meioContatoId),
    ultimoContatoEm: form.ultimoContatoEm,
});

/** Dias desde o último contato, contados em dias de calendário */
export const diasSemContato = (lead: Pick<LeadResponse, 'ultimoContatoEm'>) =>
    diasEntre(paraInputDate(lead.ultimoContatoEm), hojeInputDate());

/** Opções do filtro "sem contato há": o filtro envia o dia limite ao backend */
export const OPCOES_SEM_CONTATO = [7, 15, 30, 60, 90];

export const limiteSemContato = (dias: number) => somarDias(hojeInputDate(), -dias);
