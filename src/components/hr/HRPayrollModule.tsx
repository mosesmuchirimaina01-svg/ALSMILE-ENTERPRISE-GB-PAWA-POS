import React, { useState } from "react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Users, DollarSign, CreditCard, LayoutDashboard,
  TrendingUp, FileText
} from "lucide-react";

import { EmployeeManagement } from "./EmployeeManagement";
import { PayrollProcessing } from "./PayrollProcessing";
import { EmployeeAdvances } from "./EmployeeAdvances";
import { PayrollDashboard } from "./PayrollDashboard";
import { ProfitImpact } from "./ProfitImpact";
import { SalaryReports } from "./SalaryReports";

const hrTabs = [
  { id: "dashboard", label: "DASHBOARD", icon: LayoutDashboard },
  { id: "employees", label: "EMPLOYEES", icon: Users },
  { id: "payroll", label: "PAYROLL", icon: DollarSign },
  { id: "advances", label: "ADVANCES", icon: CreditCard },
  { id: "profit-impact", label: "PROFIT IMPACT", icon: TrendingUp },
  { id: "reports", label: "REPORTS", icon: FileText },
];

const HRPayrollModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <div className="h-full flex flex-col">
      <ScrollArea className="w-full whitespace-nowrap shrink-0">
        <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
          {hrTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded text-[10px] font-semibold uppercase transition-colors shrink-0 ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-3 w-3" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      <div className="flex-1 overflow-auto mt-2">
        {activeTab === "dashboard" && <PayrollDashboard />}
        {activeTab === "employees" && <EmployeeManagement />}
        {activeTab === "payroll" && <PayrollProcessing />}
        {activeTab === "advances" && <EmployeeAdvances />}
        {activeTab === "profit-impact" && <ProfitImpact />}
        {activeTab === "reports" && <SalaryReports />}
      </div>
    </div>
  );
};

export default HRPayrollModule;
