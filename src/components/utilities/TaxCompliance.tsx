import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Receipt, Lock, Unlock, AlertTriangle, Calendar, Settings } from "lucide-react";
import { format } from "date-fns";

interface TaxRate {
  id: string;
  name: string;
  rate: number;
  is_default: boolean;
  is_active: boolean;
}

interface FiscalPeriod {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: 'open' | 'closed' | 'locked';
  locked_by?: string;
  locked_at?: string;
}

export const TaxCompliance: React.FC = () => {
  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();
  const [showLockDialog, setShowLockDialog] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<FiscalPeriod | null>(null);

  const [taxRates, setTaxRates] = useState<TaxRate[]>([
    { id: "1", name: "STANDARD VAT", rate: 16, is_default: true, is_active: true },
    { id: "2", name: "ZERO RATED", rate: 0, is_default: false, is_active: true },
    { id: "3", name: "EXEMPT", rate: 0, is_default: false, is_active: true },
  ]);

  const [fiscalPeriods, setFiscalPeriods] = useState<FiscalPeriod[]>([
    { id: "1", name: "JANUARY 2025", start_date: "2025-01-01", end_date: "2025-01-31", status: "open" },
    { id: "2", name: "DECEMBER 2024", start_date: "2024-12-01", end_date: "2024-12-31", status: "closed" },
    { id: "3", name: "NOVEMBER 2024", start_date: "2024-11-01", end_date: "2024-11-30", status: "locked", locked_by: "Admin", locked_at: "2024-12-15T10:00:00Z" },
  ]);

  const [vatEnabled, setVatEnabled] = useState(true);
  const [pinNumber, setPinNumber] = useState("P001234567X");

  const handleLockPeriod = async () => {
    if (!selectedPeriod) return;

    try {
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'LOCK_FISCAL_PERIOD',
        entity_type: 'fiscal_period',
        entity_id: selectedPeriod.id,
        new_values: { period: selectedPeriod.name, locked_at: new Date().toISOString() }
      });

      setFiscalPeriods(prev => prev.map(p => 
        p.id === selectedPeriod.id 
          ? { ...p, status: 'locked' as const, locked_by: profile?.full_name, locked_at: new Date().toISOString() }
          : p
      ));

      toast({ title: "PERIOD LOCKED", description: `${selectedPeriod.name} has been locked` });
      setShowLockDialog(false);
    } catch (error: any) {
      toast({ title: "ERROR", description: error.message, variant: "destructive" });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open': return <Badge variant="default" className="text-[8px] px-1 py-0">OPEN</Badge>;
      case 'closed': return <Badge variant="secondary" className="text-[8px] px-1 py-0">CLOSED</Badge>;
      case 'locked': return <Badge variant="destructive" className="text-[8px] px-1 py-0"><Lock className="h-2 w-2 mr-0.5" />LOCKED</Badge>;
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* VAT Configuration */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Receipt className="h-3 w-3" />
              VAT CONFIGURATION
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-[10px]">VAT ENABLED</Label>
              <Switch checked={vatEnabled} onCheckedChange={setVatEnabled} />
            </div>
            <div>
              <Label className="text-[10px]">TAX PIN NUMBER</Label>
              <Input
                value={pinNumber}
                onChange={(e) => setPinNumber(e.target.value)}
                className="h-7 text-[10px] font-mono"
              />
            </div>
            <ScrollArea className="h-[150px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] py-1 px-2">TAX TYPE</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">RATE %</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">DEFAULT</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">STATUS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {taxRates.map((rate) => (
                    <TableRow key={rate.id} className="text-[10px]">
                      <TableCell className="py-1 px-2">{rate.name}</TableCell>
                      <TableCell className="py-1 px-2">{rate.rate}%</TableCell>
                      <TableCell className="py-1 px-2">{rate.is_default ? '✓' : '-'}</TableCell>
                      <TableCell className="py-1 px-2">
                        <Badge variant={rate.is_active ? "default" : "secondary"} className="text-[8px] px-1 py-0">
                          {rate.is_active ? "ACTIVE" : "INACTIVE"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Fiscal Period Control */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Calendar className="h-3 w-3" />
              FISCAL PERIOD CONTROL
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[250px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-[10px] py-1 px-2">PERIOD</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">DATES</TableHead>
                    <TableHead className="text-[10px] py-1 px-2">STATUS</TableHead>
                    <TableHead className="text-[10px] py-1 px-2 text-center">ACTION</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fiscalPeriods.map((period) => (
                    <TableRow key={period.id} className="text-[10px]">
                      <TableCell className="py-1 px-2 font-semibold">{period.name}</TableCell>
                      <TableCell className="py-1 px-2">
                        {format(new Date(period.start_date), 'MMM d')} - {format(new Date(period.end_date), 'MMM d')}
                      </TableCell>
                      <TableCell className="py-1 px-2">{getStatusBadge(period.status)}</TableCell>
                      <TableCell className="py-1 px-2 text-center">
                        {period.status !== 'locked' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-5 text-[9px]"
                            onClick={() => { setSelectedPeriod(period); setShowLockDialog(true); }}
                          >
                            <Lock className="h-2.5 w-2.5 mr-0.5" />
                            LOCK
                          </Button>
                        )}
                        {period.status === 'locked' && (
                          <span className="text-[9px] text-muted-foreground">
                            {period.locked_by}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Lock Period Dialog */}
      <Dialog open={showLockDialog} onOpenChange={setShowLockDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
              LOCK FISCAL PERIOD
            </DialogTitle>
            <DialogDescription className="text-xs">
              Locking {selectedPeriod?.name} will prevent any further modifications to transactions in this period. 
              This action requires admin authorization and will be permanently logged.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-destructive/10 border border-destructive/20 rounded p-3 text-xs">
            <p className="font-semibold">WARNING:</p>
            <ul className="list-disc list-inside mt-1 space-y-1 text-muted-foreground">
              <li>No sales or purchases can be backdated to this period</li>
              <li>No adjustments can be made to transactions in this period</li>
              <li>This action cannot be undone without system admin access</li>
            </ul>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowLockDialog(false)}>CANCEL</Button>
            <Button variant="destructive" size="sm" onClick={handleLockPeriod}>
              <Lock className="h-3 w-3 mr-1" />
              LOCK PERIOD
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
