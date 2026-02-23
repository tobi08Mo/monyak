import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import SignInForm from '@/components/auth/SignInForm';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';
import medusaLogo from '@/assets/medusa-logo.png';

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
        <div className="flex items-center gap-2">
          <img src={medusaLogo} alt="Oracle Market" width={44} height={44} className="mix-blend-screen" />
          <span className="font-bold text-foreground text-lg">Oracle Market</span>
        </div>
        <LanguageToggle variant="icon" />
      </div>

      <div className="flex min-h-[calc(100vh-45px)]">
        {/* Left side - Info panel (desktop only) */}
        <div className="hidden lg:flex lg:w-1/2 bg-card border-r border-border">
          <div className="flex flex-col justify-center items-center w-full p-12">
            <div className="max-w-sm space-y-6">
              {/* Medusa Logo */}
              <div className="text-center">
                <div className="inline-block mb-4">
                  <img src={medusaLogo} alt="Oracle Market" width={130} height={130} className="mix-blend-screen" />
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

            {/* Medusa Logo for mobile */}
            <div className="lg:hidden text-center">
              <img src={medusaLogo} alt="Oracle Market" width={80} height={80} className="inline-block mix-blend-screen" />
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