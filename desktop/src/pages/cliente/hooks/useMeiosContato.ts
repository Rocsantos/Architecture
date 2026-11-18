import { useEffect, useState } from 'react';
import { leadBuscarMeiosContato, type IMeioContato } from '../../../services/leads.service';

/** Canais da tabela MeioContato (ADR 011). O service guarda a lista em cache; se falhar, fica vazia. */
export function useMeiosContato(): IMeioContato[] {
    const [meios, setMeios] = useState<IMeioContato[]>([]);

    useEffect(() => {
        let ativo = true;
        leadBuscarMeiosContato()
            .then(lista => ativo && setMeios(lista))
            .catch(() => ativo && setMeios([]));
        return () => { ativo = false; };
    }, []);

    return meios;
}
