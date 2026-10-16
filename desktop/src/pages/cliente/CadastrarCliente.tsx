import React, { useState } from 'react';
// Importações baseadas na estrutura do seu projeto
// import { Alert } from '../../components/ui/Alert';
// import api from '../../services/api';

interface ClienteFormData {
    cpf: string;
    nome: string;
    dataNascimento: string;
    email: string;
    celular: string;
    estadoCivil: string;
    conjuge?: string;
    endereco: {
        cep: string;
        estado: string;
        bairro: string;
        cidade: string;
        logradouro: string;
        numero: string;
        complemento: string;
    };

    ehEmpresa: string;
    cnpj?: string;
    razaoSocial?: string;
    nomeFantasia?: string;
    clienteResponsavel?: string;
    responsavelNome?: string;
    responsavelCpf?: string;
}

export const CadastrarCliente: React.FC = () => {
    const clienteVazio: ClienteFormData = {
        cpf: '',
        nome: '',
        dataNascimento: new Date().toString(),
        email: '',
        celular: '',
        estadoCivil: '',
        conjuge: '',
        endereco: {
            cep: '',
            estado: '',
            cidade: '',
            bairro: '',
            logradouro: '',
            numero: '',
            complemento: '',
        },
        ehEmpresa: 'Não',
        cnpj: '',
        razaoSocial: '',
        nomeFantasia: '',
        clienteResponsavel: 'Não',
        responsavelNome: '',
        responsavelCpf: ''
    }

    const [formData, setFormData] = useState<ClienteFormData>(clienteVazio);

    const [status, setStatus] = useState<{ type: 'success' | 'error' | '', message: string }>({
        type: '',
        message: ''
    });
    const [loading, setLoading] = useState(false);

    const ESTADOS_BRASILEIROS = [
        'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
        'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
    ];

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        console.log(value);
        if (name.startsWith('endereco.')) {
            const chave = name.split('.')[1];
            setFormData(prev => ({
                ...prev,
                endereco: {
                    ...prev.endereco,
                    [chave]: value
                }
            }));
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: value
            }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatus({ type: '', message: '' });

        try {
            // Exemplo de chamada à API utilizando o serviço configurado no seu projeto
            // await api.post('/clientes', formData);

            // Simulando um delay de rede
            await new Promise(resolve => setTimeout(resolve, 1000));

            setStatus({ type: 'success', message: 'Cliente cadastrado com sucesso!' });
            setFormData(clienteVazio);
        } catch (error) {
            setStatus({ type: 'error', message: 'Erro ao cadastrar o cliente. Tente novamente.' });
            console.error('Erro no cadastro:', error);
        } finally {
            setLoading(false);
        }
    };

    const handlePrintEmpty = (e: React.MouseEvent) => {
        e.preventDefault();

        // 1. Salva os dados que o usuário já digitou
        const dadosDigitados = { ...formData };

        // 2. Limpa o formulário temporariamente
        setFormData(clienteVazio);

        // 3. Aguarda um milissegundo para o React renderizar os inputs vazios na tela
        setTimeout(() => {
            window.print();
            // 4. Assim que a janela de impressão fechar, restaura os dados digitados
            setFormData(dadosDigitados);
        }, 100);
    };

    let cepAntigo = '';
    const handleCepBlur = async (e: React.FocusEvent<HTMLInputElement>) => {
        const cepLimpo = e.target.value.replace(/\D/g, '');

        if (cepLimpo == cepAntigo) return;

        cepAntigo = cepLimpo;

        if (cepLimpo.length === 8) {
            try {
                const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
                const data = await response.json();

                if (!data.erro) {
                    setFormData(prev => ({
                        ...prev,
                        endereco: {
                            ...prev.endereco,
                            logradouro: data.logradouro || '',
                            bairro: data.bairro || '',
                            cidade: data.localidade || '',
                            estado: data.uf || ''
                        }
                    }));
                } else {
                    alert("CEP não encontrado.");
                }
            } catch (error) {
                console.error("Erro ao buscar o CEP:", error);
                alert("Erro ao buscar o CEP. Verifique sua conexão.");
            }
        }
    };

    return (
        <div className="page-container" style={{
            padding: '24px',
            maxWidth: '100%',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center'
        }}>
            <h2 style={{ marginBottom: '24px' }}>Cadastrar Cliente</h2>

            {/* Caso possua o componente Alert, você pode usá-lo assim: */}
            {/* {status.message && <Alert type={status.type} message={status.message} />} */}
            {status.message && (
                <div style={{
                    padding: '12px',
                    marginBottom: '20px',
                    borderRadius: '4px',
                    backgroundColor: status.type === 'success' ? '#d4edda' : '#f8d7da',
                    color: status.type === 'success' ? '#155724' : '#721c24'
                }}>
                    {status.message}
                </div>
            )}

            <form onSubmit={handleSubmit} style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
            }}>
                <div className="form-body" style={{
                    width: '100%',
                    display: 'flex',
                    flexWrap: 'wrap',
                    flexDirection: 'row',
                    gap: '16px',
                    alignItems: 'center'
                }}>
                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                        <label htmlFor="nome" style={{ display: 'block', marginBottom: '8px' }}>Nome Completo</label>
                        <input
                            type="text"
                            id="nome"
                            name="nome"
                            value={formData.nome}
                            onChange={handleChange}
                            required
                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            placeholder="Digite o nome do cliente"
                        />
                    </div>

                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                        <label htmlFor="email" style={{ display: 'block', marginBottom: '8px' }}>E-mail</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            required
                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            placeholder="exemplo@email.com"
                        />
                    </div>

                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                        <label htmlFor="cpf" style={{ display: 'block', marginBottom: '8px' }}>CPF</label>
                        <input
                            type="text"
                            id="cpf"
                            name="cpf"
                            value={formData.cpf}
                            onChange={handleChange}
                            required
                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            placeholder="000.000.000-00"
                        />
                    </div>

                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                        <label htmlFor="dataNascimento" style={{ display: 'block', marginBottom: '8px' }}>Data de Nascimento</label>
                        <input
                            type="date"
                            id="dataNascimento"
                            name="dataNascimento"
                            value={formData.dataNascimento}
                            onChange={handleChange}
                            required
                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                        />
                    </div>

                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                        <label htmlFor="celular" style={{ display: 'block', marginBottom: '8px' }}>Número de celular</label>
                        <input
                            type="text"
                            id="celular"
                            name="celular"
                            value={formData.celular}
                            onChange={handleChange}
                            required
                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            placeholder="(00) 00000-0000"
                        />
                    </div>

                    <div className="estadoCivil" style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: '16px' }}>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="estadoCivil" style={{ display: 'block', marginBottom: '8px' }}>Estado Cívil</label>
                            <select
                                id="estadoCivil"
                                name="estadoCivil"
                                value={formData.estadoCivil}
                                onChange={handleChange}
                                required
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            >
                                <option value="">Selecione</option>
                                <option value="Solteiro">Solteiro</option>
                                <option value="Casado">Casado</option>
                                <option value="União Estável">União Estável</option>
                                <option value="Divorciado">Divorciado</option>
                                <option value="Viúvo">Viúvo</option>
                            </select>
                        </div>

                        {(formData.estadoCivil === 'Casado' || formData.estadoCivil === 'União Estável') && (
                            <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                                <label htmlFor="conjuge" style={{ display: 'block', marginBottom: '8px' }}>Nome do Cônjuge</label>
                                <input
                                    type="text"
                                    id="conjuge"
                                    name="conjuge"
                                    value={formData.conjuge}
                                    onChange={handleChange}
                                    required
                                    style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                    placeholder="Digite o nome do cônjuge"
                                />
                            </div>
                        )}
                    </div>

                    <div className="endereco" style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="cep" style={{ display: 'block', marginBottom: '8px' }}>CEP</label>
                            <input
                                type="text"
                                id="endereco.cep"
                                name="endereco.cep"
                                value={formData.endereco.cep}
                                onChange={handleChange}
                                onBlur={handleCepBlur} // <--- Dispara a busca na API ao sair do campo
                                maxLength={9}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                placeholder="00000-000"
                            />
                        </div>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="uf" style={{ display: 'block', marginBottom: '8px' }}>UF</label>
                            <select
                                id="uf"
                                name="endereco.estado"
                                value={formData.endereco.estado}
                                onChange={handleChange}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            >
                                <option value="">--</option>
                                {ESTADOS_BRASILEIROS.map((estado) => (
                                    <option key={estado} value={estado}>
                                        {estado}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="cidade" style={{ display: 'block', marginBottom: '8px' }}>Cidade</label>
                            <input
                                type="text"
                                id="cidade"
                                name="endereco.cidade"
                                value={formData.endereco.cidade}
                                onChange={handleChange}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            />
                        </div>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="bairro" style={{ display: 'block', marginBottom: '8px' }}>Bairro</label>
                            <input
                                type="text"
                                id="bairro"
                                name="endereco.bairro"
                                value={formData.endereco.bairro}
                                onChange={handleChange}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                            />
                        </div>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="logradouro" style={{ display: 'block', marginBottom: '8px' }}>Logradouro</label>
                            <input
                                type="text"
                                id="logradouro"
                                name="endereco.logradouro"
                                value={formData.endereco.logradouro}
                                onChange={handleChange}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                placeholder="Rua, Avenida, etc."
                            />
                        </div>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="numero" style={{ display: 'block', marginBottom: '8px' }}>Número</label>
                            <input
                                type="text"
                                id="numero"
                                name="endereco.numero"
                                value={formData.endereco.numero}
                                onChange={handleChange}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                placeholder="Nº"
                            />
                        </div>

                        <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                            <label htmlFor="complemento" style={{ display: 'block', marginBottom: '8px' }}>Complemento</label>
                            <input
                                type="text"
                                id="complemento"
                                name="endereco.complemento"
                                value={formData.endereco.complemento}
                                onChange={handleChange}
                                style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                placeholder="Apto, Bloco, Casa (Opcional)"
                            />
                        </div>
                    </div>

                    <div className="form-group" style={{ width: '40vw', minWidth: '300px', display: 'flex', flexDirection: 'row', gap: '16px', margin: '8px 0px 0px 8px' }}>
                        <label htmlFor="ehEmpresa" style={{ display: 'block', marginBottom: '8px' }}>Possui Empresa?</label>
                        <div style={{ display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'center' }}>
                            <input type="radio" onChange={handleChange} name="ehEmpresa" id="sim" value="Sim" />
                            <label htmlFor="ehEmpresa" style={{ display: 'block', marginBottom: '8px', alignSelf: 'center' }}>Sim</label>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'center' }}>
                            <input type="radio" onChange={handleChange} name="ehEmpresa" id="nao" value="Não" />
                            <label htmlFor="ehEmpresa" style={{ display: 'block', marginBottom: '8px', alignSelf: 'center' }}>Não</label>
                        </div>
                    </div>

                    {formData.ehEmpresa == "Sim" && (
                        <div className="PJ" style={{ width: '100%', display: 'flex', flexWrap: 'wrap', flexDirection: 'row', gap: '16px' }}>
                            <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                                <label htmlFor="razaoSocial" style={{ display: 'block', marginBottom: '8px' }}>Nome da Empresa</label>
                                <input
                                    type="text"
                                    id="razaoSocial"
                                    name="razaoSocial"
                                    value={formData.razaoSocial}
                                    onChange={handleChange}
                                    required
                                    style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                    placeholder="Digite o nome da empresa"
                                />
                            </div>

                            <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                                <label htmlFor="cnpj" style={{ display: 'block', marginBottom: '8px' }}>CNPJ</label>
                                <input
                                    type="text"
                                    id="cnpj"
                                    name="cnpj"
                                    value={formData.cnpj}
                                    onChange={handleChange}
                                    required
                                    style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                    placeholder="00.000.000/0000-00"
                                />
                            </div>


                            <div className="form-group" style={{ width: '40vw', minWidth: '300px', display: 'flex', flexDirection: 'row', gap: '16px', margin: '16px 0px 0px 8px' }}>
                                <label htmlFor="clienteResponsavel" style={{ display: 'block', marginBottom: '8px' }}>O Cliente é Responsavel Legal pela Empresa?</label>
                                <div style={{ display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'center' }}>
                                    <input type="radio" onChange={handleChange} name="clienteResponsavel" id="sim" value="Sim" />
                                    <label htmlFor="clienteResponsavel" style={{ display: 'block', marginBottom: '8px', alignSelf: 'center' }}>Sim</label>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'center' }}>
                                    <input type="radio" onChange={handleChange} name="clienteResponsavel" id="nao" value="Não" />
                                    <label htmlFor="clienteResponsavel" style={{ display: 'block', marginBottom: '8px', alignSelf: 'center' }}>Não</label>
                                </div>
                            </div>

                            {formData.clienteResponsavel == 'Não' && (
                                <div className='responsavelPJ' style={{ width: '100%', display: 'flex', flexWrap: 'wrap', flexDirection: 'row', gap: '16px' }}>
                                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                                        <label htmlFor="responsavelNome" style={{ display: 'block', marginBottom: '8px' }}>Nome do Responsável</label>
                                        <input
                                            type="text"
                                            id="responsavelNome"
                                            name="responsavelNome"
                                            value={formData.responsavelNome}
                                            onChange={handleChange}
                                            required
                                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                            placeholder="Digite o nome do responsável"
                                        />
                                    </div>

                                    <div className="form-group" style={{ width: '40vw', minWidth: '300px' }}>
                                        <label htmlFor="responsavelCpf" style={{ display: 'block', marginBottom: '8px' }}>CPF do Responsável</label>
                                        <input
                                            type="text"
                                            id="responsavelCpf"
                                            name="responsavelCpf"
                                            value={formData.responsavelCpf}
                                            onChange={handleChange}
                                            required
                                            style={{ width: 'auto', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                                            placeholder="00.000.000-00"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="no-print" style={{
                    display: 'flex',
                    gap: '16px',
                    marginTop: '32px',
                    marginLeft: 'auto',
                    marginRight: '0'
                }}>
                    <button
                        type="button"
                        onClick={handlePrintEmpty}
                        style={{
                            padding: '12px 24px',
                            backgroundColor: '#6c757d',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer'
                        }}
                    >
                        Imprimir Formulário Vazio
                    </button>

                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            minWidth: '200px',
                            padding: '12px 24px',
                            backgroundColor: '#007bff',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            opacity: loading ? 0.7 : 1,
                        }}
                    >
                        {loading ? 'Salvando...' : 'Salvar Cliente'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default CadastrarCliente;
