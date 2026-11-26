import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoSelect, CampoTextarea, CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { useAuth } from '../../services/auth.context';
import { ITipoServicoResumo, tiposServicoListar } from '../../services/catalogos.service';
import {
    CodigoTipoCampo,
    modeloBriefingAtualizar,
    modeloBriefingBuscarPorId,
    modeloBriefingBuscarTiposCampo,
    modeloBriefingCadastrar,
} from '../../services/modelosBriefing.service';
import { pode } from '../../services/permissoes.service';
import type { RespostasNaTela } from '../briefing/briefing.respostas';
import { FormularioBriefing } from '../briefing/components/FormularioBriefing';
import { EditorCampo, PaletaCampos } from './components/EditorCampo';
import {
    CampoEditavel,
    campoNovo,
    chavesDe,
    formDoModelo,
    formInicial,
    LIMITE_DESCRICAO,
    LIMITE_TITULO,
    ModeloForm,
    paraPayload,
    paraPreVisualizacao,
    TIPOS_NA_PALETA,
    validarModelo,
} from './modeloBriefing.form';

interface CadastrarModeloBriefingProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Construtor do modelo de briefing (ADR 016): campos de vários tipos, grupos repetíveis e títulos de seção,
 * reordenados com ↑ e ↓. A aba "Pré-visualizar" mostra o formulário como a equipe vai preenchê-lo.
 * Com `?copiar=ID`, começa da cópia de outro modelo.
 */
export const CadastrarModeloBriefing: React.FC<CadastrarModeloBriefingProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const [busca] = useSearchParams();
    const modeloId = id === undefined ? null : Number(id);
    const copiarDe = modeloId === null && busca.get('copiar') ? Number(busca.get('copiar')) : null;
    const { user } = useAuth();
    const podeSalvar = pode(user, 'MODELO_BRIEFING', modeloId === null ? 'criar' : 'editar');

    const [form, setForm] = useState<ModeloForm>(formInicial);
    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [nomes, setNomes] = useState<Map<CodigoTipoCampo, string>>(new Map(TIPOS_NA_PALETA.map(t => [t.tipo, t.tipo])));
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [aba, setAba] = useState<'montar' | 'previa'>('montar');
    const [respostasPrevia, setRespostasPrevia] = useState<RespostasNaTela>({});

    useEffect(() => {
        const origem = modeloId ?? copiarDe;
        Promise.all([
            tiposServicoListar().catch(() => []),
            modeloBriefingBuscarTiposCampo(),
            origem === null ? Promise.resolve(null) : modeloBriefingBuscarPorId(origem),
        ])
            .then(([listaTipos, tiposCampo, modelo]) => {
                setTipos(listaTipos);
                setNomes(new Map(tiposCampo.map(t => [t.codigo, t.nome])));
                if (modelo) setForm(formDoModelo(modelo, modeloId === null));
            })
            .catch(err => setErroCarregamento(mensagemDe(err)))
            .finally(() => setCarregando(false));
    }, [modeloId, copiarDe]);

    const usadas = useMemo(() => chavesDe(form.campos), [form.campos]);
    const previa = useMemo(() => paraPreVisualizacao(form.campos), [form.campos]);

    const mudarCampos = (campos: CampoEditavel[]) => setForm(atual => ({ ...atual, campos }));
    const adicionar = (tipo: CodigoTipoCampo) => mudarCampos([...form.campos, campoNovo(tipo, usadas)]);
    const mover = (i: number, passo: -1 | 1) => {
        const campos = [...form.campos];
        const destino = i + passo;
        if (destino < 0 || destino >= campos.length) return;
        [campos[i], campos[destino]] = [campos[destino], campos[i]];
        mudarCampos(campos);
    };

    const salvar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarModelo(form);
        if (invalido) return setErro(invalido);
        setSalvando(true);
        setErro(null);
        try {
            const payload = paraPayload(form);
            await (modeloId === null ? modeloBriefingCadastrar(payload) : modeloBriefingAtualizar(modeloId, payload));
            onNavigate?.('modelos-briefing');
        } catch (err) {
            setErro(mensagemDe(err));
            setSalvando(false);
        }
    };

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando modelo...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o modelo</h3>
                    <p>{erroCarregamento}</p>
                </div>
            );
        }
        return (
            <form onSubmit={salvar} className="cliente-form">
                <SecaoCard titulo="📋 Modelo" descricao="Briefings já feitos guardam a cópia dos campos: mudar o modelo não os altera.">
                    <div className="form-grid">
                        <CampoTexto label="Título *" largo value={form.titulo} maxLength={LIMITE_TITULO} placeholder="Ex: Briefing residencial"
                            onChange={e => setForm(atual => ({ ...atual, titulo: e.target.value }))} />
                        <CampoSelect
                            label="Tipo de serviço"
                            value={form.tipoServicoId}
                            onChange={e => setForm(atual => ({ ...atual, tipoServicoId: e.target.value }))}
                            opcoes={[{ value: '', label: 'Qualquer' }, ...tipos.map(t => ({ value: t.id, label: t.titulo }))]}
                        />
                        <CampoTextarea label="Descrição" largo rows={2} value={form.descricao} maxLength={LIMITE_DESCRICAO}
                            placeholder="Para que serve o modelo" onChange={e => setForm(atual => ({ ...atual, descricao: e.target.value }))} />
                    </div>
                </SecaoCard>

                <div className="dashboard-panel-card">
                    <div className="os-abas" role="tablist">
                        <button type="button" role="tab" aria-selected={aba === 'montar'} className={`os-aba${aba === 'montar' ? ' is-ativa' : ''}`} onClick={() => setAba('montar')}>
                            ✏️ Montar ({form.campos.length})
                        </button>
                        <button type="button" role="tab" aria-selected={aba === 'previa'} className={`os-aba${aba === 'previa' ? ' is-ativa' : ''}`} onClick={() => setAba('previa')}>
                            👁 Pré-visualizar
                        </button>
                    </div>

                    {aba === 'montar' ? (
                        <div className="modelo-briefing-campos">
                            {form.campos.length === 0 && (
                                <p className="cel-sub">Formulário vazio: escolha abaixo o tipo do primeiro campo.</p>
                            )}
                            {form.campos.map((campo, i) => (
                                <EditorCampo
                                    key={campo.uid}
                                    campo={campo}
                                    indice={i}
                                    total={form.campos.length}
                                    usadas={usadas}
                                    nomes={nomes}
                                    onMudar={novo => mudarCampos(form.campos.map((c, j) => (j === i ? novo : c)))}
                                    onMover={passo => mover(i, passo)}
                                    onRemover={() => mudarCampos(form.campos.filter((_, j) => j !== i))}
                                />
                            ))}
                            <div className="modelo-briefing-adicionar">
                                <strong>+ Adicionar campo</strong>
                                <PaletaCampos nomes={nomes} onEscolher={adicionar} />
                            </div>
                        </div>
                    ) : (
                        <div className="modelo-briefing-previa">
                            <p className="cel-sub">Assim a equipe vê o formulário. As respostas daqui não são gravadas.</p>
                            <FormularioBriefing campos={previa} respostas={respostasPrevia} onMudar={setRespostasPrevia} />
                        </div>
                    )}
                </div>

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={() => onNavigate?.('modelos-briefing')} disabled={salvando}>
                        Cancelar
                    </button>
                    {podeSalvar && (
                        <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                            {salvando ? 'Salvando Modelo...' : 'Salvar Modelo'}
                        </button>
                    )}
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView={modeloId === null ? 'cadastrar-modelo-briefing' : 'editar-modelo-briefing'} onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1000px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos • Briefing</span>
                        <h1 className="welcome-title">{modeloId === null ? 'Novo Modelo de Briefing' : 'Editar Modelo de Briefing'}</h1>
                        <p className="welcome-subtitle">As perguntas que a equipe faz ao cliente antes do contrato</p>
                    </div>
                </header>
                {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarModeloBriefing;
