/**
 * Segredos descartáveis só para a suíte de testes (setup do Jest).
 * Não são credenciais reais e nunca devem ser usados fora de teste:
 * o código de produção exige as variáveis no .env e falha sem elas.
 */
process.env.JWT_SECRET ??= 'segredo-descartavel-de-teste-jwt';
process.env.TUTOR_JWT_SECRET ??= 'segredo-descartavel-de-teste-tutor';
