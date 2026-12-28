import React, { useEffect } from "react";
import { Route, Switch, useLocation, Redirect } from "wouter";
import BereshitLogo from "@/components/BereshitLogo";
import LoginPage from "./login";
import RegisterPage from "./register";

export default function AuthPage() {
  const [location, navigate] = useLocation();

  // Redireciona para login se estiver apenas em /auth
  useEffect(() => {
    if (location === "/auth") {
      navigate("/auth/login");
    }
  }, [location, navigate]);

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-background">
      {/* Logo no topo */}
      <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-20">
        <BereshitLogo />
      </div>

      {/* Modal centralizado */}
      <div className="relative z-10 bg-card rounded-2xl shadow-2xl p-8 w-full max-w-md mx-4 border border-border">
        <Switch>
          <Route path="/auth/login" component={LoginPage} />
          <Route path="/auth/register" component={RegisterPage} />
          <Route path="/auth">
            <Redirect to="/auth/login" />
          </Route>
        </Switch>
      </div>
    </div>
  );
}