import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useVisitorTracking } from '@/hooks/useVisitorTracking';
import { useTheme } from '@/contexts/ThemeContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { ChevronLeft, Moon, Sun, Eraser, ShieldHalf, ArrowDownToLine, SquareArrowOutUpRight, Eye } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function Settings() {
  const navigate = useNavigate();
  const { user, loading, signOut } = useAuth();
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [deletingAccount, setDeletingAccount] = useState(false);

  useVisitorTracking('/settings');

  const handleDeleteAccount = async () => {
    if (!user) return;

    setDeletingAccount(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-user-account', {
        method: 'POST'
      });

      if (error) {
        throw error;
      }

      await signOut();
      
      toast({
        title: t('settings.accountDeleted'),
        description: t('settings.accountDeletedDesc'),
      });

      navigate('/auth');
    } catch (error) {
      console.error('Error deleting account:', error);
      toast({
        title: t('action.error'),
        description: t('settings.deleteError'),
        variant: 'destructive',
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-8 max-w-2xl">
        <div className="flex items-center gap-2 sm:gap-4 mb-4 sm:mb-8">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => navigate('/marketplace')}
            className="flex items-center gap-1 sm:gap-2 shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{t('nav.back')}</span>
          </Button>
          <h1 className="text-xl sm:text-3xl font-bold truncate">{t('settings.title')}</h1>
        </div>

      <div className="space-y-6">

        {/* Privacy & Security Guide */}
        <Card id="privacy-guide">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldHalf className="h-5 w-5" />
              {t('settings.privacyTitle')}
            </CardTitle>
            <CardDescription>
              {t('settings.privacyDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">{t('settings.torTitle')}</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  {t('settings.torDesc')}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <a href="https://www.torproject.org/download/" target="_blank" rel="noopener noreferrer">
                      <ArrowDownToLine className="h-4 w-4 mr-2" />
                      {t('settings.torDownload')}
                      <SquareArrowOutUpRight className="h-3 w-3 ml-1" />
                    </a>
                  </Button>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">{t('settings.vpnTitle')}</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  {t('settings.vpnDesc')}
                </p>
                <ul className="text-sm space-y-1 ml-4">
                  <li>• <strong>Mullvad:</strong> {t('settings.vpnMullvad')}</li>
                  <li>• <strong>ProtonVPN:</strong> {t('settings.vpnProton')}</li>
                  <li>• <strong>IVPN:</strong> {t('settings.vpnIVPN')}</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">{t('settings.btcTitle')}</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  {t('settings.btcDesc')}
                </p>
                <ul className="text-sm space-y-1 ml-4">
                  <li>• <strong>Coin-Mixing:</strong> {t('settings.btcMixing')}</li>
                  <li>• <strong>New Addresses:</strong> {t('settings.btcNewAddress')}</li>
                  <li>• <strong>Monero:</strong> {t('settings.btcMonero')}</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">{t('settings.behaviorTitle')}</h4>
                <ul className="text-sm space-y-1 ml-4">
                  <li>• {t('settings.behaviorNoRealName')}</li>
                  <li>• {t('settings.behaviorRecreate')}</li>
                  <li>• {t('settings.behaviorNoReuse')}</li>
                  <li>• {t('settings.behaviorClearData')}</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">{t('settings.toolsTitle')}</h4>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" asChild className="text-xs sm:text-sm">
                    <a href="https://tails.boum.org/" target="_blank" rel="noopener noreferrer">
                      <SquareArrowOutUpRight className="h-3 w-3 mr-1" />
                      Tails OS
                    </a>
                  </Button>
                  <Button variant="outline" size="sm" asChild className="text-xs sm:text-sm">
                    <a href="https://www.whonix.org/" target="_blank" rel="noopener noreferrer">
                      <SquareArrowOutUpRight className="h-3 w-3 mr-1" />
                      Whonix
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Account Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eraser className="h-5 w-5" />
              {t('settings.accountMgmt')}
            </CardTitle>
            <CardDescription>
              {t('settings.accountMgmtDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="w-full">
                  <Eraser className="h-4 w-4 mr-2" />
                  {t('settings.deleteAccount')}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('settings.deleteConfirmTitle')}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t('settings.deleteConfirmDesc')}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t('action.cancel')}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteAccount}
                    disabled={deletingAccount}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {deletingAccount ? t('settings.deleting') : t('settings.deleteAccount')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  );
}
