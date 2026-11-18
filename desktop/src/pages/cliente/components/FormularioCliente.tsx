import React from 'react';
import { ImovelModal } from '../../imovel/components/ImovelModal';
import type { ClienteFormControle } from '../hooks/useClienteForm';
import { AnexoDocumentoButton } from './AnexoDocumentoButton';
import { SecaoContatos } from './SecaoContatos';
import { SecaoEmpresas } from './SecaoEmpresas';
import { SecaoImoveis } from './SecaoImoveis';
import { SecaoPessoaFisica } from './SecaoPessoaFisica';
import { SecaoTipoCliente } from './SecaoTipoCliente';
import type { RenderAnexo } from './secao.tipos';

interface FormularioClienteProps {
    controle: ClienteFormControle;
    /** Texto do botão de envio quando não está salvando */
    rotuloSalvar: string;
    /** Botão secundário: limpar (página) ou cancelar (modal) */
    acaoSecundaria: { rotulo: string; onClick: () => void };
}

/** Seções do cadastro de cliente: usado na página de clientes e na conversão de lead */
export const FormularioCliente: React.FC<FormularioClienteProps> = ({ controle, rotuloSalvar, acaoSecundaria }) => {
    const {
        form, handleChange, alterarPessoa, alterarTipo, alterarEmpresa, alterarRepresentante, adicionarEmpresa,
        removerEmpresa, buscarEmpresa, modoEdicao, salvando, etapaSalvamento, documentosPendentes, copias,
        anexarDocumento, removerDocumento, imoveis, imovelAberto, abrirImovel, fecharImovel, confirmarImovel,
        removerImovel, contextoImovel, submit,
    } = controle;
    const imovelEmEdicao = imovelAberto?.chave ? imoveis.find(i => i.chave === imovelAberto.chave) : undefined;

    const renderAnexo: RenderAnexo = (tipo, descricao, rotulo, empresa) => {
        const dono = empresa ? form.empresas.find(e => e.chave === empresa) : undefined;
        const jaArquivado = dono
            ? (tipo === 'CNPJ' ? dono.copiaCnpj : dono.copiaContratoSocial)
            : (tipo === 'CPF' ? copias.CPF : tipo === 'RG' && copias.RG);
        return (
            <AnexoDocumentoButton
                tipo={tipo}
                descricao={descricao}
                rotulo={rotulo}
                pendente={documentosPendentes.find(d => d.tipoDocumento === tipo && d.empresa === empresa)}
                jaArquivado={jaArquivado}
                onAnexar={(t, d, arquivo) => anexarDocumento(t, d, arquivo, empresa)}
                onRemover={t => removerDocumento(t, empresa)}
            />
        );
    };

    return (
        <form onSubmit={submit} className="cliente-form">
            <SecaoTipoCliente tipo={form.tipo} onAlterar={alterarTipo} bloqueado={modoEdicao} />
            {form.tipo === 'PF' && <SecaoPessoaFisica form={form} onChange={alterarPessoa} renderAnexo={renderAnexo} />}
            <SecaoEmpresas
                tipo={form.tipo}
                empresas={form.empresas}
                renderAnexo={renderAnexo}
                onAdicionar={adicionarEmpresa}
                onRemover={removerEmpresa}
                onAlterar={alterarEmpresa}
                onAlterarRepresentante={alterarRepresentante}
                onBuscarCnpj={buscarEmpresa}
            />
            <SecaoContatos form={form} onChange={handleChange} />
            <SecaoImoveis imoveis={imoveis} onAdicionar={() => abrirImovel()} onEditar={abrirImovel} onRemover={removerImovel} />

            <div className="cliente-acoes-form">
                <button type="button" className="vital-btn vital-btn-ghost" onClick={acaoSecundaria.onClick} disabled={salvando}>
                    {acaoSecundaria.rotulo}
                </button>
                <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                    {etapaSalvamento ?? rotuloSalvar}
                </button>
            </div>

            {imovelAberto && (
                <ImovelModal
                    imovelId={imovelEmEdicao?.id}
                    inicial={imovelEmEdicao?.form && { form: imovelEmEdicao.form, documentos: imovelEmEdicao.documentos }}
                    contexto={contextoImovel}
                    imoveisDoCliente={imoveis.flatMap(i => (i.id ? [i.id] : []))}
                    rotuloConfirmar={imovelEmEdicao ? 'Aplicar alterações' : 'Adicionar ao cliente'}
                    onFechar={fecharImovel}
                    onConfirmar={confirmarImovel}
                />
            )}
        </form>
    );
};
