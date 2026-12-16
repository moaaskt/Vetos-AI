import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, apiErrorMessage } from '../../lib/api';
import { useTutorAuth } from '../../context/TutorAuthContext';
import { AlertCircle, PawPrint } from 'lucide-react';

export function TutorVerify() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginWithToken } = useTutorAuth();
  
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorMsg, setErrorMsg] = useState('');
  // O link é de uso único: verificar uma só vez, mesmo com re-render/StrictMode.
  const verificationStarted = useRef(false);

  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;

    const verifyToken = async () => {
      const token = searchParams.get('token');
      
      if (!token) {
        setStatus('error');
        setErrorMsg('Link inválido. Nenhum token de acesso encontrado na URL.');
        return;
      }

      try {
        const response = await api.post('/tutor/auth/verify', { token });
        const { accessToken, refreshToken, tutor } = response.data;
        
        loginWithToken(accessToken, refreshToken, tutor);
        navigate('/tutor', { replace: true });
      } catch (err) {
        setStatus('error');
        setErrorMsg(apiErrorMessage(err, 'O link de acesso é inválido ou expirou.'));
      }
    };

    verifyToken();
  }, [searchParams, navigate, loginWithToken]);

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 font-sans text-foreground">
      <section className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PawPrint className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <p className="flex items-center gap-2 font-heading text-2xl font-semibold tracking-[-0.02em]">
              VetOS
              <span className="rounded-full badge-primary px-2.5 py-0.5 font-sans text-xs font-medium">Tutor</span>
            </p>
            <p className="text-sm text-muted-foreground">Portal do tutor</p>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 text-center sm:p-8">
          {status === 'verifying' ? (
            <div aria-busy="true">
              <div className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-2 border-muted border-t-primary" aria-hidden="true"></div>
              <h1 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">Autenticando...</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Verificando seu acesso seguro. Aguarde um momento.
              </p>
            </div>
          ) : (
            <div role="alert">
              <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full icon-danger">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">Acesso negado</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {errorMsg}
              </p>
              <button
                onClick={() => navigate('/tutor/login')}
                className="mt-6 w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                Solicitar novo acesso
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
