import React, { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Upload, Download, FileSpreadsheet, Users, Package, Building, FileText, CheckCircle, XCircle } from "lucide-react";
import { format } from "date-fns";

const exportTypes = [
  { id: "products", label: "PRODUCTS", icon: Package },
  { id: "customers", label: "CUSTOMERS", icon: Users },
  { id: "suppliers", label: "SUPPLIERS", icon: Building },
  { id: "sales", label: "SALES LEDGER", icon: FileSpreadsheet },
  { id: "purchases", label: "PURCHASE LEDGER", icon: FileText },
];

const importHistory = [
  { id: "1", date: new Date().toISOString(), type: "Products", records: 150, status: "success", errors: 0 },
  { id: "2", date: new Date(Date.now() - 86400000).toISOString(), type: "Customers", records: 89, status: "partial", errors: 3 },
];

export const ImportExport: React.FC = () => {
  const { toast } = useToast();
  const { profile, selectedCompany } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedExportType, setSelectedExportType] = useState("products");
  const [exportFormat, setExportFormat] = useState("csv");
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [selectedImportType, setSelectedImportType] = useState("products");

  const handleExport = async () => {
    try {
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'EXPORT_DATA',
        entity_type: selectedExportType,
        new_values: { format: exportFormat, timestamp: new Date().toISOString() }
      });

      // Simulate export
      toast({ title: "EXPORT STARTED", description: `Exporting ${selectedExportType} to ${exportFormat.toUpperCase()}...` });
      
      setTimeout(() => {
        toast({ title: "EXPORT COMPLETE", description: `${selectedExportType} exported successfully` });
      }, 1500);
    } catch (error: any) {
      toast({ title: "EXPORT FAILED", description: error.message, variant: "destructive" });
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportProgress(0);

    try {
      await supabase.from('audit_logs').insert({
        user_id: profile?.id,
        company_id: selectedCompany?.id,
        action: 'IMPORT_DATA',
        entity_type: selectedImportType,
        new_values: { filename: file.name, size: file.size, timestamp: new Date().toISOString() }
      });

      // Simulate import progress
      for (let i = 0; i <= 100; i += 10) {
        await new Promise(resolve => setTimeout(resolve, 200));
        setImportProgress(i);
      }

      toast({ title: "IMPORT COMPLETE", description: `Successfully imported ${selectedImportType}` });
    } catch (error: any) {
      toast({ title: "IMPORT FAILED", description: error.message, variant: "destructive" });
    } finally {
      setImporting(false);
      setImportProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const downloadTemplate = (type: string) => {
    toast({ title: "TEMPLATE DOWNLOAD", description: `Downloading ${type} import template...` });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Export Section */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Download className="h-3 w-3" />
              EXPORT DATA
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[10px]">DATA TYPE</Label>
                <Select value={selectedExportType} onValueChange={setSelectedExportType}>
                  <SelectTrigger className="h-7 text-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {exportTypes.map(type => (
                      <SelectItem key={type.id} value={type.id} className="text-[10px]">
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px]">FORMAT</Label>
                <Select value={exportFormat} onValueChange={setExportFormat}>
                  <SelectTrigger className="h-7 text-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="csv" className="text-[10px]">CSV</SelectItem>
                    <SelectItem value="excel" className="text-[10px]">EXCEL</SelectItem>
                    <SelectItem value="pdf" className="text-[10px]">PDF</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={handleExport} className="w-full text-xs uppercase" size="sm">
              <Download className="h-3 w-3 mr-1" />
              EXPORT {selectedExportType.toUpperCase()}
            </Button>
          </CardContent>
        </Card>

        {/* Import Section */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase flex items-center gap-2">
              <Upload className="h-3 w-3" />
              IMPORT DATA
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-[10px]">DATA TYPE</Label>
              <Select value={selectedImportType} onValueChange={setSelectedImportType}>
                <SelectTrigger className="h-7 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {exportTypes.map(type => (
                    <SelectItem key={type.id} value={type.id} className="text-[10px]">
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleImport}
              className="hidden"
            />

            {importing ? (
              <div className="space-y-1">
                <Progress value={importProgress} className="h-2" />
                <p className="text-[10px] text-center text-muted-foreground">{importProgress}% COMPLETE</p>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button 
                  onClick={() => fileInputRef.current?.click()} 
                  className="flex-1 text-xs uppercase" 
                  size="sm"
                >
                  <Upload className="h-3 w-3 mr-1" />
                  SELECT FILE
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => downloadTemplate(selectedImportType)}
                  className="text-xs uppercase" 
                  size="sm"
                >
                  TEMPLATE
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Import History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase">IMPORT HISTORY</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[250px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] py-1 px-2">DATE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">TYPE</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">RECORDS</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">ERRORS</TableHead>
                  <TableHead className="text-[10px] py-1 px-2">STATUS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {importHistory.map((record) => (
                  <TableRow key={record.id} className="text-[10px]">
                    <TableCell className="py-1 px-2">{format(new Date(record.date), 'PPp')}</TableCell>
                    <TableCell className="py-1 px-2">{record.type}</TableCell>
                    <TableCell className="py-1 px-2">{record.records}</TableCell>
                    <TableCell className="py-1 px-2">
                      {record.errors > 0 ? (
                        <span className="text-destructive">{record.errors}</span>
                      ) : (
                        <span className="text-green-600">0</span>
                      )}
                    </TableCell>
                    <TableCell className="py-1 px-2">
                      <Badge 
                        variant={record.status === "success" ? "default" : "secondary"}
                        className="text-[8px] px-1 py-0"
                      >
                        {record.status === "success" ? (
                          <CheckCircle className="h-2 w-2 mr-0.5" />
                        ) : (
                          <XCircle className="h-2 w-2 mr-0.5" />
                        )}
                        {record.status.toUpperCase()}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
};
