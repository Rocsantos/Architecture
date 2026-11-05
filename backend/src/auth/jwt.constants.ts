/** Segredo de assinatura do JWT. Vem do `.env`; sem ele a API não sobe. */
export function jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET não definido no .env.');
    }
    return secret;
}
