/**
 * Data de hoje no fuso do escritório (Brasília), como meia-noite UTC.
 * É o formato das colunas de data de calendário: o container roda em UTC, e `new Date()`
 * depois das 21h de Brasília já cairia no dia seguinte.
 */
export function hojeNoEscritorio(agora: Date = new Date()): Date {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(agora);
    return new Date(`${partes}T00:00:00.000Z`);
}
