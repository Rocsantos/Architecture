import { useState } from 'react';
import { somenteDigitos } from '../../../utils/formatters';

export interface EnderecoViaCep {
    logradouro: string;
    bairro: string;
    cidade: string;
    estado?: string;
}

/**
 * Consulta o ViaCEP quando o CEP informado possui 8 dígitos.
 */
export function useBuscaCep(
    onEncontrado: (endereco: EnderecoViaCep) => void,
    onErro: (mensagem: string) => void
) {
    const [buscandoCep, setBuscandoCep] = useState(false);

    const buscarCep = async (cep: string) => {
        const cepLimpo = somenteDigitos(cep);
        if (cepLimpo.length !== 8) return;

        setBuscandoCep(true);
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
            const data = await response.json();
            if (data.erro) {
                onErro('CEP informado não foi localizado.');
                return;
            }
            onEncontrado({
                logradouro: data.logradouro || '',
                bairro: data.bairro || '',
                cidade: data.localidade || '',
                estado: data.uf || undefined,
            });
        } catch (error) {
            console.error('Erro ao consultar CEP:', error);
            onErro('Falha ao buscar CEP. Verifique a conexão com a internet.');
        } finally {
            setBuscandoCep(false);
        }
    };

    return { buscandoCep, buscarCep };
}
