import { test, expect } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Regressão: boot com access token do tutor expirado chamava
 * POST /tutor/auth/refresh 2× (efeito de inicialização do
 * TutorAuthProvider rodando em dobro no StrictMode de dev). Com a rotação
 * de refresh do backend, a 2ª chamada mandava o token já revogado, levava
 * 401 e o catch limpava a sessão recém-gravada, derrubando para o login.
 *
 * O mock abaixo simula a rotação real: cada refreshToken só vale uma vez;
 * reusar um já rotacionado responde 401. A correção é o single-flight
 * compartilhado em lib/api.ts (refreshTutorSession), usado pelo provider e
 * pelo retry 401 do interceptor — 1 chamada por refreshToken.
 */

function makeJwt(expSecondsFromNow: number, jti: string): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expSecondsFromNow;
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: 'tutor-1', exp, jti })}.assinatura`;
}

interface TutorMockState {
  refreshCalls: number;
  validRefreshToken: string;
  acceptedAccessTokens: Set<string>;
}

async function installTutorMock(
  target: Page | BrowserContext,
  state: TutorMockState,
): Promise<void> {
  let rotation = 1;

  await target.route('**/api/tutor/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (url.pathname.endsWith('/tutor/auth/refresh')) {
      state.refreshCalls += 1;
      // Janela para a montagem irmã do StrictMode / a outra aba tentarem
      // renovar ao mesmo tempo — é aí que o single-flight precisa segurar.
      await new Promise((resolve) => setTimeout(resolve, 250));
      const { refreshToken } = request.postDataJSON() as { refreshToken?: string };
      if (refreshToken !== state.validRefreshToken) {
        // Token já rotacionado/revogado: o backend real responde 401.
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Refresh token inválido' }),
        });
        return;
      }
      rotation += 1;
      state.validRefreshToken = `refresh-${rotation}`;
      const accessToken = makeJwt(15 * 60, `access-${rotation}`);
      state.acceptedAccessTokens.add(accessToken);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken,
          refreshToken: state.validRefreshToken,
          tutor: { id: 'tutor-1', publicId: 'pub-1' },
        }),
      });
      return;
    }

    const authorization = request.headers()['authorization'] ?? '';
    const accessToken = authorization.replace(/^Bearer /, '');
    if (!state.acceptedAccessTokens.has(accessToken)) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Token expirado' }),
      });
      return;
    }

    if (url.pathname.endsWith('/tutor/me')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'tutor-1',
          name: 'Maria Silva',
          preferredChannel: 'EMAIL',
          locale: 'pt-BR',
          timezone: 'America/Sao_Paulo',
        }),
      });
      return;
    }

    if (url.pathname.endsWith('/tutor/pets')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
      return;
    }

    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

async function seedTutorSession(page: Page, accessToken: string): Promise<void> {
  await page.goto('/tutor/login');
  await page.evaluate((token) => {
    localStorage.setItem('tutor_access_token', token);
    localStorage.setItem('tutor_refresh_token', 'refresh-1');
    localStorage.setItem(
      'tutor_data',
      JSON.stringify({ id: 'tutor-1', publicId: 'pub-1' }),
    );
  }, accessToken);
}

test.describe('Refresh do tutor (single-flight)', () => {
  test('boot com access expirado em StrictMode faz 1 refresh e entra logado', async ({
    page,
  }) => {
    const state: TutorMockState = {
      refreshCalls: 0,
      validRefreshToken: 'refresh-1',
      acceptedAccessTokens: new Set(),
    };
    await installTutorMock(page, state);
    await seedTutorSession(page, makeJwt(-60, 'access-expirado'));

    await page.goto('/tutor');

    await expect(page.getByRole('heading', { name: 'Olá, Maria' })).toBeVisible();
    await expect(page).toHaveURL(/\/tutor$/);
    expect(state.refreshCalls).toBe(1);
    // Sessão rotacionada persistida (uma única vez, pelo single-flight).
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('tutor_refresh_token')))
      .toBe('refresh-2');
  });

  test('401 no meio da sessão renova 1× e repete as chamadas', async ({ page }) => {
    const validAccess = makeJwt(15 * 60, 'access-inicial');
    const state: TutorMockState = {
      refreshCalls: 0,
      validRefreshToken: 'refresh-1',
      acceptedAccessTokens: new Set([validAccess]),
    };
    await installTutorMock(page, state);
    await seedTutorSession(page, validAccess);

    await page.goto('/tutor');
    await expect(page.getByRole('heading', { name: 'Olá, Maria' })).toBeVisible();
    expect(state.refreshCalls).toBe(0);

    // Servidor passa a recusar o access atual (vencido/revogado): no reload
    // o provider ainda o considera utilizável pelo exp, então quem renova é
    // o interceptor, com /tutor/me e /tutor/pets tomando 401 em paralelo.
    state.acceptedAccessTokens.clear();
    await page.reload();

    await expect(page.getByRole('heading', { name: 'Olá, Maria' })).toBeVisible();
    await expect(page).toHaveURL(/\/tutor$/);
    expect(state.refreshCalls).toBe(1);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('tutor_refresh_token')))
      .toBe('refresh-2');
  });

  test('duas abas com access expirado compartilham 1 refresh', async ({ context }) => {
    const state: TutorMockState = {
      refreshCalls: 0,
      validRefreshToken: 'refresh-1',
      acceptedAccessTokens: new Set(),
    };
    await installTutorMock(context, state);

    const pageA = await context.newPage();
    const pageB = await context.newPage();
    await seedTutorSession(pageA, makeJwt(-60, 'access-expirado'));

    await Promise.all([pageA.goto('/tutor'), pageB.goto('/tutor')]);

    await expect(pageA.getByRole('heading', { name: 'Olá, Maria' })).toBeVisible();
    await expect(pageB.getByRole('heading', { name: 'Olá, Maria' })).toBeVisible();
    expect(state.refreshCalls).toBe(1);
  });
});
