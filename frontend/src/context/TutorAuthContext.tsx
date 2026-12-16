/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { refreshTutorSession } from '../lib/api';
import { tutorApi } from '../services/api/tutor';
import { clearTutorClinicLogoCache } from '../lib/tutorClinicLogo';
import {
  TUTOR_ACCESS_TOKEN_KEY,
  TUTOR_DATA_KEY,
  TUTOR_REFRESH_TOKEN_KEY,
  TUTOR_SESSION_EXPIRED_EVENT,
  clearTutorSession,
  isTokenUsable,
} from '../lib/session';

interface Tutor {
  id: string;
  publicId: string;
}

interface TutorAuthContextType {
  tutor: Tutor | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginWithToken: (accessToken: string, refreshToken: string, tutorData: Tutor) => void;
  logout: () => void;
}

const TutorAuthContext = createContext<TutorAuthContextType | undefined>(undefined);

function readStoredTutor(): Tutor | null {
  try {
    const stored = localStorage.getItem(TUTOR_DATA_KEY);
    return stored ? (JSON.parse(stored) as Tutor) : null;
  } catch {
    return null;
  }
}

function storeTutorSession(accessToken: string, refreshToken: string, tutor: Tutor) {
  localStorage.setItem(TUTOR_ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(TUTOR_REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(TUTOR_DATA_KEY, JSON.stringify(tutor));
}

export function TutorAuthProvider({ children }: { children: ReactNode }) {
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    const refreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY);
    // Saída local imediata; a revogação no backend é best-effort e nunca
    // bloqueia o logout (endpoint idempotente, só precisa do refreshToken).
    clearTutorSession();
    clearTutorClinicLogoCache();
    setTutor(null);
    setIsAuthenticated(false);
    if (refreshToken) {
      tutorApi.logout(refreshToken).catch(() => {
        // Sem rede/servidor: a sessão local já foi encerrada.
      });
    }
  }, []);

  const loginWithToken = useCallback(
    (accessToken: string, refreshToken: string, tutorData: Tutor) => {
      storeTutorSession(accessToken, refreshToken, tutorData);
      setTutor(tutorData);
      setIsAuthenticated(true);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    const initializeAuth = async () => {
      const accessToken = localStorage.getItem(TUTOR_ACCESS_TOKEN_KEY);
      const refreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY);
      const storedTutor = readStoredTutor();

      // Access token do tutor dura 15 min: existir no localStorage não basta.
      // Vencido/ilegível, tenta o refresh (30 dias) antes de considerar logado.
      if (isTokenUsable(accessToken) && storedTutor) {
        if (!cancelled) {
          setTutor(storedTutor);
          setIsAuthenticated(true);
          setIsLoading(false);
        }
        return;
      }

      if (refreshToken) {
        try {
          // Single-flight compartilhado com o interceptor (lib/api.ts): o
          // StrictMode em dev roda este efeito 2×, mas só sai uma chamada de
          // refresh por refreshToken e a sessão rotacionada é gravada uma
          // única vez lá dentro — aqui só refletimos o resultado no estado.
          const refreshed = await refreshTutorSession();
          const currentRefreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY);
          const sessionStillCurrent =
            currentRefreshToken === refreshToken ||
            (refreshed.refreshToken !== undefined &&
              currentRefreshToken === refreshed.refreshToken);
          if (!cancelled && sessionStillCurrent) {
            setTutor(refreshed.tutor ?? readStoredTutor());
            setIsAuthenticated(true);
          }
        } catch {
          // Refresh recusado/expirado: sessão encerrada, volta ao login. Só
          // limpa/derruba se a sessão armazenada ainda é a que falhou (ou já
          // foi limpa pela montagem irmã do StrictMode); um login novo feito
          // durante a renovação não pode ser apagado por este catch.
          const currentRefreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY);
          if (currentRefreshToken === refreshToken) {
            clearTutorSession();
          }
          if (!cancelled && (currentRefreshToken === refreshToken || currentRefreshToken === null)) {
            setTutor(null);
            setIsAuthenticated(false);
          }
        }
      } else if (accessToken || storedTutor) {
        // Resíduo de sessão vencida sem refresh: limpa para não cair em
        // tela autenticada quebrada (saudação vazia, lista zerada).
        clearTutorSession();
      }

      if (!cancelled) {
        setIsLoading(false);
      }
    };

    initializeAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  // 401 sem refresh válido (interceptor em lib/api.ts): derruba o estado e a
  // rota protegida redireciona para /tutor/login, sem tocar na sessão principal.
  useEffect(() => {
    const onSessionExpired = () => {
      setTutor(null);
      setIsAuthenticated(false);
      setIsLoading(false);
    };
    window.addEventListener(TUTOR_SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => window.removeEventListener(TUTOR_SESSION_EXPIRED_EVENT, onSessionExpired);
  }, []);

  const value = useMemo(
    () => ({ tutor, isAuthenticated, isLoading, loginWithToken, logout }),
    [tutor, isAuthenticated, isLoading, loginWithToken, logout],
  );

  return <TutorAuthContext.Provider value={value}>{children}</TutorAuthContext.Provider>;
}

export function useTutorAuth() {
  const context = useContext(TutorAuthContext);
  if (context === undefined) {
    throw new Error('useTutorAuth must be used within a TutorAuthProvider');
  }
  return context;
}
