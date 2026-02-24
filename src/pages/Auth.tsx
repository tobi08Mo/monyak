import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import SignInForm from '@/components/auth/SignInForm';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';
import medusaLogo from '@/assets/medusa-logo.png';
import darkTextureBg from '@/assets/dark-texture-bg.jpg';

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
        title: (result as any).blocked ? t('auth.ipBlocked') : t('auth.loginError'),
        description,
        variant: "destructive"
      });
    } else {
      toast({
        title: t('auth.loginSuccess'),
        description: t('auth.welcomeBack')
      });
      navigate(from, { replace: true });
    }
    setIsLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">{t('auth.loading')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: `url(${darkTextureBg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      {/* Top bar */}
      <div className="border-b border-border bg-card px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src={medusaLogo} alt="Oracle Market" width={44} height={44} className="mix-blend-screen" />
          <span className="font-display font-bold tracking-[0.1em] text-foreground text-lg uppercase">Oracle <span className="font-normal text-muted-foreground">Market</span></span>
        </div>
        <LanguageToggle variant="icon" />
      </div>

      <div className="flex min-h-[calc(100vh-45px)]">
        {/* Left side - Info panel (desktop only) */}
        <div className="hidden lg:flex lg:w-1/2 bg-card border-r border-border">
          <div className="flex flex-col justify-center items-center w-full p-12">
            <div className="max-w-sm space-y-6">
              <div className="text-center">
                <div className="inline-block mb-4">
                  <img src={medusaLogo} alt="Oracle Market" width={130} height={130} className="mix-blend-screen" />
                </div>
                <h1 className="text-2xl font-display font-bold tracking-[0.12em] text-foreground uppercase">Oracle <span className="font-normal text-muted-foreground">Market</span></h1>
                <p className="text-muted-foreground mt-2">
                  {t('auth.trustedMarketplace')}
                </p>
              </div>

              <hr className="border-border" />

              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 border border-border bg-background">
                  <span className="font-bold text-foreground">✓</span>
                  <div>
                    <p className="font-bold text-foreground text-sm">{t('auth.maxSecurity')}</p>
                    <p className="text-xs text-muted-foreground">{t('auth.encryptedTransactions')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 border border-border bg-background">
                  <span className="font-bold text-foreground">✓</span>
                  <div>
                    <p className="font-bold text-foreground text-sm">{t('auth.verifiedSellers')}</p>
                    <p className="text-xs text-muted-foreground">{t('auth.safelistOnly')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Login Form */}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-6">
            <div className="lg:hidden text-center">
              <img src={medusaLogo} alt="Oracle Market" width={80} height={80} className="inline-block mix-blend-screen" />
              <p className="font-display font-bold tracking-[0.1em] text-foreground mt-1 uppercase">Oracle <span className="font-normal text-muted-foreground">Market</span></p>
            </div>

            <div className="space-y-3">
              <div className="p-4 border border-border bg-card">
                <p className="text-sm text-muted-foreground mb-1">
                  {t('auth.telegramAccount')}
                </p>
                <a href="https://t.me/OracleMarketSupport" target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline">
                  @OracleMarketSupport
                </a>
              </div>

              <div className="p-4 border border-border bg-card">
                <p className="text-sm text-muted-foreground mb-1">
                  {t('auth.joinCommunity')}
                </p>
                <a href="https://t.me/OracleMarkett" target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline">
                  Oracle Market Chat →
                </a>
              </div>
            </div>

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
