import React, { useState, useEffect } from 'react';
import { Clock, User, DollarSign, Building2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';

interface CashierTopBarProps {
  cashDrawerAmount?: number;
}

export const CashierTopBar: React.FC<CashierTopBarProps> = ({ cashDrawerAmount = 0 }) => {
  const { profile, selectedCompany } = useAuth();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="bg-blue-700 text-white px-4 py-2 flex items-center justify-between text-xs">
      {/* Company Name */}
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4" />
        <span className="font-bold uppercase">{selectedCompany?.name || 'GB PAWA POS'}</span>
      </div>

      {/* Running Time */}
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4" />
        <span className="font-mono">
          {format(currentTime, 'HH:mm:ss')}
        </span>
        <span className="text-blue-200">
          {format(currentTime, 'dd/MM/yyyy')}
        </span>
      </div>

      {/* Cashier Name */}
      <div className="flex items-center gap-2">
        <User className="h-4 w-4" />
        <span className="font-semibold uppercase">{profile?.full_name || 'CASHIER'}</span>
      </div>

      {/* Cash Drawer Amount */}
      <div className="flex items-center gap-2 bg-blue-800 px-3 py-1 rounded">
        <DollarSign className="h-4 w-4" />
        <span className="font-bold">
          KES {cashDrawerAmount.toFixed(2)}
        </span>
      </div>
    </div>
  );
};
