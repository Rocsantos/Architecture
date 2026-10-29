import { ApiProperty } from "@nestjs/swagger";

export class ResponseDTO<T> {
    constructor(status: number, message: string, data: T, page?: number, size?: number, total?: number) {
        this.status = status;
        this.message = message;
        this.data = data;
        this.page = page;
        this.size = size;
        this.total = total;
    }

    @ApiProperty({ type: 'number', description: 'Código de status HTTP' })
    status: number;

    @ApiProperty({ type: 'string', description: 'Mensagem de status' })
    message: string;

    @ApiProperty({ type: 'number', description: 'Página atual' })
    page?: number;

    @ApiProperty({ type: 'number', description: 'Tamanho da página' })
    size?: number;

    @ApiProperty({ type: 'number', description: 'Total de registros' })
    total?: number;

    @ApiProperty({ description: 'Dados da resposta' })
    data?: T;
}

export default ResponseDTO
