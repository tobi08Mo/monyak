import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import SplashScreen from '@/components/SplashScreen';

const Index = () => {
  const { user, loading } = useAuth();
  const [showSplash, setShowSplash] = useState(true);
  const [hasSeenSplash, setHasSeenSplash] = useState(false);
  
  console.log('Index component loaded:', { user: !!user, loading });

  // Check if user has seen splash this session
  useEffect(() => {
    try {
      const seen = sessionStorage.getItem('splashSeen');
      if (seen) {
        setShowSplash(false);
        setHasSeenSplash(true);
      }
    } catch {
      // If storage is blocked, don't get stuck on splash
      setShowSplash(false);
      setHasSeenSplash(true);
    }
  }, []);

  const handleSplashComplete = () => {
    // Never let storage errors keep the splash visible
    setShowSplash(false);
    setHasSeenSplash(true);
    try {
      sessionStorage.setItem('splashSeen', 'true');
    } catch {
      // ignore
    }
  };

  // Skip splash screen entirely for 2010s flat look
  if (!loading && !user) {
    return <Navigate to="/auth" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Laden...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/marketplace" replace />;
  }

  return <Navigate to="/auth" replace />;
};

export default Index;
