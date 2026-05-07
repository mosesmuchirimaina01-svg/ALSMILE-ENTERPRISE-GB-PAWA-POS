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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Printer, Settings, Plus, TestTube, Trash2, Wifi, WifiOff, Usb } from "lucide-react";

interface PrinterDevice {
  id: string;
  name: string;
  type: 'receipt' | 'label' | 'report';
  connection: 'usb' | 'network' | 'bluetooth';
  ip_address?: string;
  port?: number;
  status: 'online' | 'offline' | 'error';
  is_default: boolean;
  paper_width: number;
}

export const HardwarePrinterSetup: React.FC = () => {
  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [testingPrinter, setTestingPrinter] = useState<string | null>(null);

  const [printers, setPrinters] = useState<PrinterDevice[]>([
    { id: "1", name: "RECEIPT PRINTER 1", type: "receipt", connection: "usb", status: "online", is_default: true, paper_width: 80 },
    { id: "2", name: "LABEL PRINTER", type: "label", connection: "network", ip_address: "192.168.1.100", port: 9100, status: "online", is_default: false, paper_width: 58 },
    { id: "3", name: "BACKUP PRINTER", type: "receipt", connection: "network", ip_address: "192.168.1.101", port: 9100, status: "offline", is_default: false, paper_width: 80 },
  ]);

  const [newPrinter, setNewPrinter] = useState<{
    name: string;
    type: 'receipt' | 'label' | 'report';
    connection: 'usb' | 'network' | 'bluetooth';
    ip_address: string;
    port: string;
    paper_width: string;
  }>({
    name: "",
    type: "receipt",
    connection: "usb",
    ip_address: "",
    port: "9100",
    paper_width: "80",
  });

  const handleTestPrint = async (printer: PrinterDevice) => {
    setTestingPrinter(printer.id);

    await supabase.from('audit_logs').insert({
      user_id: profile?.id,
      company_id: selectedCompany?.id,
      action: 'TEST_PRINTER',
      entity_type: 'printer',
      entity_id: printer.id,
      new_values: { printer_name: printer.name }
    });

    // Simulate test print
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    toast({ 
      title: "TEST PRINT SENT", 
      description: `Test page sent to ${printer.name}` 
    });
    
    setTestingPrinter(null);
  };

  const handleAddPrinter = () => {
    if (!newPrinter.name) {
      toast({ title: "ERROR", description: "Printer name is required", variant: "destructive" });
      return;
    }

    const printer: PrinterDevice = {
      id: Date.now().toString(),
      name: newPrinter.name.toUpperCase(),
      type: newPrinter.type,
      connection: newPrinter.connection,
      ip_address: newPrinter.connection === 'network' ? newPrinter.ip_address : undefined,
      port: newPrinter.connection === 'network' ? parseInt(newPrinter.port) : undefined,
      status: 'offline',
      is_default: false,
      paper_width: parseInt(newPrinter.paper_width),
    };

    setPrinters(prev => [...prev, printer]);
    setShowAddDialog(false);
    setNewPrinter({ name: "", type: "receipt", connection: "usb", ip_address: "", port: "9100", paper_width: "80" });
    toast({ title: "PRINTER ADDED", description: `${printer.name} added successfully` });
  };

  const handleSetDefault = (id: string) => {
    setPrinters(prev => prev.map(p => ({ ...p, is_default: p.id === id })));
    toast({ title: "DEFAULT SET", description: "Default printer updated" });
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this printer?")) return;
    setPrinters(prev => prev.filter(p => p.id !== id));
    toast({ title: "PRINTER REMOVED" });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'online': return <Badge variant="default" className="text-[8px] px-1 py-0 bg-green-600">ONLINE</Badge>;
      case 'offline': return <Badge variant="secondary" className="text-[8px] px-1 py-0">OFFLINE</Badge>;
      case 'error': return <Badge variant="destructive" className="text-[8px] px-1 py-0">ERROR</Badge>;
    }
  };

  const getConnectionIcon = (connection: string) => {
    switch (connection) {
      case 'usb': return <Usb className="h-3 w-3" />;
      case 'network': return <Wifi className="h-3 w-3" />;
      case 'bluetooth': return <WifiOff className="h-3 w-3" />;
    }
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Printer className="h-3 w-3" />
              PRINTER DEVICES
            </CardTitle>
            <Button size="sm" className="h-7 text-[10px]" onClick={() => setShowAddDialog(true)}>
              <Plus className="h-3 w-3 mr-1" />
              ADD PRINTER
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[350px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] py-1 px-2">NAME</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">TYPE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">CONNECTION</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">ADDRESS</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">PAPER</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">STATUS</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">DEFAULT</TableHead>
                  <TableHead className="text-[10px] py-1 px-2 text-center">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {printers.map((printer) => (
                  <TableRow key={printer.id} className="text-[10px]">
                    <TableCell className="py-1 px-2 font-semibold">{printer.name}</TableCell>
                    <TableCell className="py-1 px-2 uppercase">{printer.type}</TableCell>
                    <TableCell className="py-1 px-2">
                      <div className="flex items-center gap-1">
                        {getConnectionIcon(printer.connection)}
                        <span className="uppercase">{printer.connection}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-1 px-2 font-mono">
                      {printer.ip_address ? `${printer.ip_address}:${printer.port}` : '-'}
                    </TableCell>
                    <TableCell className="py-1 px-2">{printer.paper_width}mm</TableCell>
                    <TableCell className="py-1 px-2">{getStatusBadge(printer.status)}</TableCell>
                    <TableCell className="py-1 px-2">
                      <Switch
                        checked={printer.is_default}
                        onCheckedChange={() => handleSetDefault(printer.id)}
                        disabled={printer.is_default}
                      />
                    </TableCell>
                    <TableCell className="py-1 px-2">
                      <div className="flex gap-1 justify-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-5 px-1 text-[9px]"
                          onClick={() => handleTestPrint(printer)}
                          disabled={testingPrinter === printer.id}
                        >
                          <TestTube className={`h-2.5 w-2.5 ${testingPrinter === printer.id ? 'animate-pulse' : ''}`} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-5 px-1 text-[9px] text-destructive"
                          onClick={() => handleDelete(printer.id)}
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Add Printer Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">ADD NEW PRINTER</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-[10px]">PRINTER NAME</Label>
              <Input
                value={newPrinter.name}
                onChange={(e) => setNewPrinter({ ...newPrinter, name: e.target.value })}
                placeholder="e.g., RECEIPT PRINTER 1"
                className="h-8 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[10px]">TYPE</Label>
                <Select value={newPrinter.type} onValueChange={(v: 'receipt' | 'label' | 'report') => setNewPrinter({ ...newPrinter, type: v })}>
                  <SelectTrigger className="h-8 text-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="receipt" className="text-[10px]">RECEIPT</SelectItem>
                    <SelectItem value="label" className="text-[10px]">LABEL</SelectItem>
                    <SelectItem value="report" className="text-[10px]">REPORT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px]">CONNECTION</Label>
                <Select value={newPrinter.connection} onValueChange={(v: 'usb' | 'network' | 'bluetooth') => setNewPrinter({ ...newPrinter, connection: v })}>
                  <SelectTrigger className="h-8 text-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usb" className="text-[10px]">USB</SelectItem>
                    <SelectItem value="network" className="text-[10px]">NETWORK</SelectItem>
                    <SelectItem value="bluetooth" className="text-[10px]">BLUETOOTH</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {newPrinter.connection === 'network' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px]">IP ADDRESS</Label>
                  <Input
                    value={newPrinter.ip_address}
                    onChange={(e) => setNewPrinter({ ...newPrinter, ip_address: e.target.value })}
                    placeholder="192.168.1.100"
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[10px]">PORT</Label>
                  <Input
                    value={newPrinter.port}
                    onChange={(e) => setNewPrinter({ ...newPrinter, port: e.target.value })}
                    placeholder="9100"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <Label className="text-[10px]">PAPER WIDTH (mm)</Label>
              <Select value={newPrinter.paper_width} onValueChange={(v) => setNewPrinter({ ...newPrinter, paper_width: v })}>
                <SelectTrigger className="h-8 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="58" className="text-[10px]">58mm</SelectItem>
                  <SelectItem value="80" className="text-[10px]">80mm</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowAddDialog(false)}>CANCEL</Button>
            <Button size="sm" onClick={handleAddPrinter}>
              <Plus className="h-3 w-3 mr-1" />
              ADD PRINTER
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
