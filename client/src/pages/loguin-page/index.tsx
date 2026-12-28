import React, { useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import BereshitLogo from "@/components/BereshitLogo";
import LoginPage from "./login";
import RegisterPage from "./register";

export default function LoguinPage() {
  const [location, navigate] = useLocation();

  // Facebook Pixel tracking
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).fbq) {
      (window as any).fbq('track', 'PageView', {
        pageName: 'loguin'
      });
      console.log('📊 Facebook Pixel: PageView tracked', { pageName: 'loguin' });
    }
  }, []);

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-background">
      {/* Modal centralizado */}
      <div className="relative z-10 bg-card rounded-3xl shadow-2xl p-8 w-full max-w-md mx-4 border border-border">
        {/* Logo no topo do modal */}
        <div className="text-center mb-8 flex flex-col items-center">
          <BereshitLogo />
          <p className="text-muted-foreground text-sm">
            Acesse sua conta ou crie uma nova para continuar
          </p>
        </div>

        <Switch>
          <Route path="/loguin/cadastro" component={RegisterPage} />
          <Route path="/loguin" component={LoginPage} />
        </Switch>
      </div>
    </div>
  );
}