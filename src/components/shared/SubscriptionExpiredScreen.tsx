import React from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

export const SubscriptionExpiredScreen: React.FC = () => {
  const { signOut, selectedCompany } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    sessionStorage.clear();
    await signOut();
    navigate("/auth");
  };

  return (
    <div className="h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full border-2 border-destructive/30 rounded-lg p-8 text-center space-y-4 bg-card shadow-lg">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mx-auto">
          <AlertTriangle className="h-8 w-8 text-destructive" />
        </div>
        <h2 className="text-lg font-bold uppercase text-destructive">
          Subscription Expired
        </h2>
        <p className="text-sm text-muted-foreground">
          Your subscription for <strong>{selectedCompany?.name || "this company"}</strong> has expired. 
          Please contact your system administrator to renew your subscription.
        </p>
        <div className="pt-2">
          <Button variant="destructive" onClick={handleLogout} className="uppercase text-xs font-semibold">
            <LogOut className="h-4 w-4 mr-2" />
            LOG OUT
          </Button>
        </div>
      </div>
    </div>
  );
};
