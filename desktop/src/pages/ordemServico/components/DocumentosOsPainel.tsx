import React, { useRef, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { abrirArquivo } from '../../../services/arquivos.service';
import { useAuth } from '../../../services/auth.context';
import { gravarDocumentoDaOs } from '../../../services/documentos.service';
import {
    CategoriaDocumentoOS,
    DocumentoDaOs,
    NOME_CATEGORIA_DOCUMENTO,
    osCadastrarDocumento,
    osDevolverDocumento,
    OrdemServicoResponse,
} from '../../../services/ordensServico.service';
import { pode } from '../../../services/permissoes.service';
import { formatarDataBR } from '../../../utils/formatters';
import { nomeClienteOs } from './OsBadges';

interface DocumentosOsPainelProps {
    os: OrdemServicoResponse;
    /** A OS atualizada, com os documentos, depois de anexar ou devolver */
    onAtualizada: (os: OrdemServicoResponse) => void;
}

const CATEGORIAS: { codigo: CategoriaDocumentoOS; dica: string }[] = [
    { codigo: 'ENTRADA', dica: 'Arquivos para fazer o trabalho' },
    { codigo: 'SAIDA', dica: 'Arquivos que a OS entrega' },
    { codigo: 'REVISAO', dica: 'Devolvidos pelo revisor com o que mudar' },
];

const LIMITE_OBSERVACAO = 500;
const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Documentos da OS por categoria (ADR 014): entrada, saída e revisão. Os arquivos vão para a pasta
 * "<cliente>/Servicos/<id> - <projeto>". Só o revisor anexa revisão ou devolve um documento como revisão.
 */
export const DocumentosOsPainel: React.FC<DocumentosOsPainelProps> = ({ os, onAtualizada }) => {
    const { user } = useAuth();
    const podeAnexar = pode(user, 'DOCUMENTO', 'criar');
    const ehRevisor = os.revisorId === user?.id;
    const entradas = useRef<Partial<Record<CategoriaDocumentoOS, HTMLInputElement | null>>>({});
    const [enviando, setEnviando] = useState<CategoriaDocumentoOS | null>(null);
    const [devolvendo, setDevolvendo] = useState<{ documentoId: number; observacao: string } | null>(null);
    const [erro, setErro] = useState<string | null>(null);

    const documentos = os.documentos ?? [];

    const anexar = async (categoria: CategoriaDocumentoOS, arquivo: File) => {
        setEnviando(categoria);
        setErro(null);
        try {
            const localizado = await gravarDocumentoDaOs(arquivo, {
                id: os.id,
                titulo: os.titulo,
                clienteId: os.clienteId,
                nomeCliente: nomeClienteOs(os),
                projeto: os.projeto,
            }, categoria);
            onAtualizada(await osCadastrarDocumento(os.id, { descricao: arquivo.name, localizado, categoria }));
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setEnviando(null);
        }
    };

    const devolver = async () => {
        if (!devolvendo) return;
        setErro(null);
        try {
            onAtualizada(await osDevolverDocumento(os.id, devolvendo.documentoId, devolvendo.observacao.trim()));
            setDevolvendo(null);
        } catch (err) {
            setErro(mensagemDe(err));
        }
    };

    const abrir = (doc: DocumentoDaOs) => abrirArquivo(doc.documento.localizado).catch(err => setErro(mensagemDe(err)));

    const podeAnexarEm = (categoria: CategoriaDocumentoOS) => podeAnexar && (categoria !== 'REVISAO' || ehRevisor);

    return (
        <>
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            {os.exigeDocumento && (
                <Alert type="info">🔒 Esta OS só pode ser concluída com algum documento anexado.</Alert>
            )}
            <div className="documentos-os">
                {CATEGORIAS.map(({ codigo, dica }) => {
                    const doGrupo = documentos.filter(d => d.categoria.codigo === codigo);
                    return (
                        <section key={codigo} className={`documentos-os-grupo is-${codigo.toLowerCase()}`}>
                            <header className="documentos-os-cabecalho">
                                <div>
                                    <h4>{NOME_CATEGORIA_DOCUMENTO[codigo]} <span className="cel-sub">({doGrupo.length})</span></h4>
                                    <span className="cel-sub">{dica}</span>
                                </div>
                                {podeAnexarEm(codigo) && (
                                    <>
                                        <input
                                            ref={el => { entradas.current[codigo] = el; }}
                                            type="file"
                                            hidden
                                            onChange={e => {
                                                const arquivo = e.target.files?.[0];
                                                e.target.value = '';
                                                if (arquivo) anexar(codigo, arquivo);
                                            }}
                                        />
                                        <button
                                            type="button"
                                            className="vital-btn vital-btn-sm vital-btn-secondary"
                                            onClick={() => entradas.current[codigo]?.click()}
                                            disabled={enviando !== null}
                                        >
                                            {enviando === codigo ? 'Enviando...' : '📎 Anexar'}
                                        </button>
                                    </>
                                )}
                            </header>
                            {doGrupo.length === 0 ? (
                                <p className="cel-sub">Nenhum documento.</p>
                            ) : (
                                <ul className="documentos-os-lista">
                                    {doGrupo.map(doc => (
                                        <li key={doc.documentoId} className="documento-os">
                                            <button type="button" className="documento-os-nome" onClick={() => abrir(doc)} title={doc.documento.localizado}>
                                                {doc.documento.descricao}
                                            </button>
                                            <span className="cel-sub">
                                                {doc.enviadoPor?.username ?? '—'} · {formatarDataBR(doc.criadoEm)}
                                            </span>
                                            {doc.observacao && <p className="documento-os-observacao">↩ {doc.observacao}</p>}
                                            {ehRevisor && codigo !== 'REVISAO' && devolvendo?.documentoId !== doc.documentoId && (
                                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost"
                                                    onClick={() => setDevolvendo({ documentoId: doc.documentoId, observacao: '' })}>
                                                    ↩ Devolver como revisão
                                                </button>
                                            )}
                                            {devolvendo?.documentoId === doc.documentoId && (
                                                <div className="documento-os-devolucao">
                                                    <textarea
                                                        className="vital-input sem-icone campo-textarea"
                                                        rows={2}
                                                        maxLength={LIMITE_OBSERVACAO}
                                                        placeholder="O que o responsável precisa mudar"
                                                        value={devolvendo.observacao}
                                                        onChange={e => setDevolvendo({ ...devolvendo, observacao: e.target.value })}
                                                        autoFocus
                                                    />
                                                    <div className="cel-acoes">
                                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => setDevolvendo(null)}>Cancelar</button>
                                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={devolver}>Devolver</button>
                                                    </div>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    );
                })}
            </div>
        </>
    );
};
