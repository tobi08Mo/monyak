import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import SignInForm from '@/components/auth/SignInForm';
import SignUpForm from '@/components/auth/SignUpForm';
import { OracleLogo } from '@/components/OracleLogo';
import { BlinkingOracleEye } from '@/components/BlinkingOracleEye';
import { LanguageToggle } from '@/components/LanguageToggle';
import { MessageCircle, Users, Shield } from 'lucide-react';
import SplashScreen from '@/components/SplashScreen';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const Auth = () => {
  const {
    user,
    signIn,
    signUp,
    loading
  } = useAuth();
  const [activeTab, setActiveTab] = useState('login');
  const { t } = useLanguage();
  const {
    toast
  } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  // Track visitor on page load
  useVisitorTracking('/auth');

  // Get the original URL the user was trying to access
  const from = (location.state as { from?: string })?.from || '/marketplace';

  const handleSplashComplete = () => {
    setShowSplash(false);
  };

  if (user && !loading) {
    return <Navigate to={from} replace />;
  }

  // Show splash screen for unauthenticated users who haven't seen it
  if (!loading && !user && showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} duration={2800} />;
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

  const handleSignUp = async (username: string, password: string) => {
    setIsLoading(true);
    const result = await signUp(username, password);
    if (result.error) {
      toast({
        title: "Registrierung fehlgeschlagen",
        description: result.error.message,
        variant: "destructive"
      });
    } else {
      toast({
        title: "Erfolgreich registriert",
        description: "Dein Account wurde erstellt. Du wirst weitergeleitet..."
      });
      navigate(from, { replace: true });
    }
    setIsLoading(false);
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'hsl(0, 0%, 4%)' }}>
        <div className="animate-spin rounded-full h-16 w-16 border-2 border-primary border-t-transparent"></div>
      </div>;
  }
  return <div className="min-h-screen flex relative" style={{ backgroundColor: 'hsl(0, 0%, 4%)', backgroundImage: 'radial-gradient(ellipse at 70% 50%, hsl(316 13% 47% / 0.06), transparent 60%)' }}>
      {/* Language Toggle - Fixed Position */}
      <div className="absolute top-4 right-4 z-50">
        <LanguageToggle variant="icon" />
      </div>

      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-card">
        {/* Subtle pattern overlay */}
        <div className="absolute inset-0 opacity-[0.02] bg-noise" />
        
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
        
        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center items-center w-full p-12">
          <div className="max-w-md space-y-8 animate-fade-in">
            <OracleLogo size="xl" animate className="justify-center" />
            
            <div className="space-y-4 text-center">
              <p className="text-lg text-muted-foreground font-body leading-relaxed">
                {t('language.german') === 'Deutsch' ? 
                  'Der vertrauenswürdigste digitale Marktplatz. Sicher, anonym und zuverlässig.' :
                  'The most trusted digital marketplace. Secure, anonymous and reliable.'}
              </p>
            </div>

            {/* Features */}
            <div className="grid gap-4 pt-8">
              <div className="flex items-center gap-4 p-4 rounded-lg bg-background/50 border border-border/50">
                <div className="p-2 rounded-full bg-primary/10">
                  <Shield className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    {t('language.german') === 'Deutsch' ? 'Maximale Sicherheit' : 'Maximum Security'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('language.german') === 'Deutsch' ? 'Verschlüsselte Transaktionen' : 'Encrypted Transactions'}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-4 p-4 rounded-lg bg-background/50 border border-border/50">
                <div className="p-2 rounded-full bg-primary/10">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    {t('language.german') === 'Deutsch' ? 'Verifizierte Verkäufer' : 'Verified Sellers'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('language.german') === 'Deutsch' ? 'Nur safelist da!' : 'Safelist only!'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
      </div>

      {/* Right side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-8">
          {/* FCK CNW Banner */}
          <div className="w-full overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 p-3 sm:p-4 mb-4 animate-fade-in">
            <div className="flex items-center justify-center">
              <span className="text-3xl sm:text-5xl md:text-6xl font-display font-black tracking-[0.15em] sm:tracking-[0.25em] text-primary animate-pulse-accent select-none"
                style={{ textShadow: '0 0 20px hsl(316 13% 47% / 0.5), 0 0 40px hsl(316 13% 47% / 0.2)' }}>
                FCK CNW
              </span>
            </div>
          </div>

          {/* Blinking Oracle Eye */}
          <div className="flex justify-center animate-fade-in mb-4">
            <BlinkingOracleEye size={100} />
          </div>
          
          {/* Mobile logo text */}
          <div className="lg:hidden flex justify-center animate-fade-in -mt-2">
            <OracleLogo size="lg" showText={true} className="justify-center" />
          </div>

          {/* Info cards */}
          <div className="space-y-4 animate-fade-in delay-100">
            <div className="p-5 rounded-xl border border-border bg-card/50 backdrop-blur-sm">
              <div className="flex items-start gap-3">
                <MessageCircle className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {t('language.german') === 'Deutsch' 
                      ? 'Um einen Account zu erhalten, schreibe auf Telegram:'
                      : 'To get an account, message us on Telegram:'}
                  </p>
                  <a href="https://t.me/OracleMarketSupport" target="_blank" rel="noopener noreferrer" className="text-primary font-medium hover:text-primary/80 transition-colors">
                    @OracleMarketSupport
                  </a>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-border bg-card/50 backdrop-blur-sm">
              <div className="flex items-start gap-3">
                <Users className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {t('language.german') === 'Deutsch' 
                      ? 'Tritt unserer Community bei:'
                      : 'Join our community:'}
                  </p>
                  <a href="http://t.me/oracleXmarket" target="_blank" rel="noopener noreferrer" className="text-primary font-medium hover:text-primary/80 transition-colors">
                    Oracle Market Chat →
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Auth Tabs */}
          <div className="animate-fade-in delay-200">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="login">
                  {t('language.german') === 'Deutsch' ? 'Anmelden' : 'Login'}
                </TabsTrigger>
                <TabsTrigger value="register">
                  {t('language.german') === 'Deutsch' ? 'Registrieren' : 'Register'}
                </TabsTrigger>
              </TabsList>
              <div className="transition-all duration-300 ease-in-out">
                <TabsContent value="login" className="animate-fade-in data-[state=inactive]:animate-fade-out">
                  <SignInForm onSubmit={handleSignIn} isLoading={isLoading} />
                </TabsContent>
                <TabsContent value="register" className="animate-fade-in data-[state=inactive]:animate-fade-out">
                  <SignUpForm 
                    onSubmit={handleSignUp} 
                    isLoading={isLoading}
                    title={t('language.german') === 'Deutsch' ? 'Registrieren' : 'Register'}
                    description={t('language.german') === 'Deutsch' ? 'Erstelle deinen Account' : 'Create your account'}
                  />
                </TabsContent>
              </div>
            </Tabs>
          </div>

          {/* Footer */}
          
        </div>
      </div>
    </div>;
};
export default Auth;