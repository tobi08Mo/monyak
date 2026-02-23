import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import SignInForm from '@/components/auth/SignInForm';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';

const Auth = () => {
  const { user, signIn, loading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);

  useVisitorTracking('/auth');

  const from = (location.state as { from?: string })?.from || '/marketplace';

  if (user && !loading) {
    return <Navigate to={from} replace />;
  }

  const handleSignIn = async (username: string, password: string) => {
    setIsLoading(true);
    const result = await signIn(username, password);
    if (result.error) {
      const description = (result as any).blocked ? result.error.message : (result as any).remainingAttempts !== undefined ? `${result.error.message}` : result.error.message;
      toast({
        title: (result as any).blocked ? "IP blockiert" : "Anmeldung fehlgeschlagen",
        description,
        variant: "destructive"
      });
    } else {
      toast({
        title: "Erfolgreich angemeldet",
        description: "Willkommen zurück!"
      });
      navigate(from, { replace: true });
    }
    setIsLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Laden...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="border-b border-border bg-card px-4 py-2 flex items-center justify-between">
        <span className="font-bold text-foreground text-lg">Oracle Market</span>
        <LanguageToggle variant="icon" />
      </div>

      <div className="flex min-h-[calc(100vh-45px)]">
        {/* Left side - Info panel (desktop only) */}
        <div className="hidden lg:flex lg:w-1/2 bg-card border-r border-border">
          <div className="flex flex-col justify-center items-center w-full p-12">
            <div className="max-w-sm space-y-6">
              {/* Simple eye icon */}
              <div className="text-center">
                <div className="inline-block border-2 border-foreground rounded-full p-6 mb-4">
                  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-foreground">
                    <path d="M32 12C18 12 8 32 8 32C8 32 18 52 32 52C46 52 56 32 56 32C56 32 46 12 32 12Z" stroke="currentColor" strokeWidth="2" fill="none" />
                    <circle cx="32" cy="32" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
                    <circle cx="32" cy="32" r="5" fill="currentColor" />
                  </svg>
                </div>
                <h1 className="text-2xl font-bold text-foreground">Oracle Market</h1>
                <p className="text-muted-foreground mt-2">
                  {t('language.german') === 'Deutsch' 
                    ? 'Der vertrauenswürdigste digitale Marktplatz.'
                    : 'The most trusted digital marketplace.'}
                </p>
              </div>

              <hr className="border-border" />

              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 border border-border bg-background">
                  <span className="font-bold text-foreground">✓</span>
                  <div>
                    <p className="font-bold text-foreground text-sm">
                      {t('language.german') === 'Deutsch' ? 'Maximale Sicherheit' : 'Maximum Security'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('language.german') === 'Deutsch' ? 'Verschlüsselte Transaktionen' : 'Encrypted Transactions'}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 border border-border bg-background">
                  <span className="font-bold text-foreground">✓</span>
                  <div>
                    <p className="font-bold text-foreground text-sm">
                      {t('language.german') === 'Deutsch' ? 'Verifizierte Verkäufer' : 'Verified Sellers'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('language.german') === 'Deutsch' ? 'Nur safelist da!' : 'Safelist only!'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Login Form */}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-6">
            {/* FCK CNW Banner - flat style */}
            <div className="w-full border-2 border-foreground bg-card p-4 text-center">
              <span className="text-3xl sm:text-4xl font-bold tracking-widest text-foreground select-none">
                FCK CNW
              </span>
            </div>

            {/* Simple eye for mobile */}
            <div className="lg:hidden text-center">
              <svg width="48" height="48" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-foreground inline-block">
                <path d="M32 12C18 12 8 32 8 32C8 32 18 52 32 52C46 52 56 32 56 32C56 32 46 12 32 12Z" stroke="currentColor" strokeWidth="2" fill="none" />
                <circle cx="32" cy="32" r="12" stroke="currentColor" strokeWidth="2" fill="none" />
                <circle cx="32" cy="32" r="5" fill="currentColor" />
              </svg>
              <p className="font-bold text-foreground mt-1">Oracle Market</p>
            </div>

            {/* Info boxes */}
            <div className="space-y-3">
              <div className="p-4 border border-border bg-card">
                <p className="text-sm text-muted-foreground mb-1">
                  {t('language.german') === 'Deutsch' 
                    ? 'Um einen Account zu erhalten, schreibe auf Telegram:'
                    : 'To get an account, message us on Telegram:'}
                </p>
                <a href="https://t.me/OracleMarketSupport" target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline">
                  @OracleMarketSupport
                </a>
              </div>

              <div className="p-4 border border-border bg-card">
                <p className="text-sm text-muted-foreground mb-1">
                  {t('language.german') === 'Deutsch' 
                    ? 'Tritt unserer Community bei:'
                    : 'Join our community:'}
                </p>
                <a href="http://t.me/oracleXmarket" target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline">
                  Oracle Market Chat →
                </a>
              </div>
            </div>

            {/* Login Form */}
            <div>
              <SignInForm onSubmit={handleSignIn} isLoading={isLoading} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;