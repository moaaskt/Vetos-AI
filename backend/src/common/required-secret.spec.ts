import { requiredSecret } from './required-secret';

describe('requiredSecret', () => {
  const original = process.env.JWT_SECRET;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = original;
    }
  });

  it('retorna o valor definido no ambiente', () => {
    process.env.JWT_SECRET = 'valor-de-teste-descartavel';
    expect(requiredSecret('JWT_SECRET')).toBe('valor-de-teste-descartavel');
  });

  it('falha alto quando a variável não existe', () => {
    delete process.env.JWT_SECRET;
    expect(() => requiredSecret('JWT_SECRET')).toThrow(/JWT_SECRET/);
  });

  it('falha alto quando ainda está com o placeholder do .env.example', () => {
    process.env.JWT_SECRET = 'troque-por-um-segredo-gerado-com-openssl';
    expect(() => requiredSecret('JWT_SECRET')).toThrow(/placeholder/);
  });
});
