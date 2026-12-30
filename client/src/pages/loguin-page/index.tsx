import { useEffect } from "react";
import { AuthScreen } from "../auth-page";
import PasswordRecovery from "./login";

export default function LoguinPage() {
  useEffect(() => {
    if ((window as any).fbq) (window as any).fbq("track","PageView",{pageName:"loguin"});
  }, []);
  return <AuthScreen recovery={<PasswordRecovery/>}/>;
}
