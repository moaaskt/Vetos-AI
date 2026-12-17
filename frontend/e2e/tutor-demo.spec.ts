import { test, expect } from '@playwright/test';

// JWT fictício com exp futuro (só para o frontend considerar a sessão válida;
// a API é interceptada, nenhum backend real é chamado).
function fakeJwt() {
  const b64 = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64({ sub: 'identity-demo', exp: Math.floor(Date.now() / 1000) + 900 })}.assinatura`;
}

test('botão Tutor na tela de login entra na área do tutor demo com os pets dele', async ({ page }) => {
  await page.route('**/api/tutor/auth/demo-session', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        accessToken: fakeJwt(),
        refreshToken: 'refresh-demo',
        expiresIn: 900,
        tutor: { id: 'identity-demo', publicId: 'TUT-DEMO' },
      }),
    }),
  );
  await page.route('**/api/tutor/me', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'identity-demo',
        name: 'João Silva',
        primaryEmail: 'joao.silva@demo.com',
        preferredChannel: 'EMAIL',
        locale: 'pt-BR',
        timezone: 'America/Sao_Paulo',
      }),
    }),
  );
  await page.route('**/api/tutor/pets', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 'pet-max',
          name: 'Max',
          species: 'Cachorro',
          breed: 'Golden Retriever',
          age: 3,
          hasPhoto: false,
          clinic: { id: 'clinic-alfa', name: 'Clínica Veterinária Alfa', hasLogo: false },
        },
        {
          id: 'pet-luna',
          name: 'Luna',
          species: 'Gato',
          breed: 'Persa',
          age: 2,
          hasPhoto: false,
          clinic: { id: 'clinic-alfa', name: 'Clínica Veterinária Alfa', hasLogo: false },
        },
      ]),
    }),
  );

  await page.goto('/login');
  await expect(page.getByRole('button', { name: /Tutor/ })).toBeVisible();
  await page.screenshot({
    path: '/home/hatch/workspace/your_files/vetos-tutor-demo/01-login-com-botao-tutor.png',
    fullPage: true,
  });

  await page.getByRole('button', { name: /Tutor/ }).click();
  await expect(page).toHaveURL(/\/tutor$/);
  await expect(page.getByText('Max')).toBeVisible();
  await expect(page.getByText('Luna')).toBeVisible();
  await page.screenshot({
    path: '/home/hatch/workspace/your_files/vetos-tutor-demo/02-area-tutor-demo.png',
    fullPage: true,
  });
});
