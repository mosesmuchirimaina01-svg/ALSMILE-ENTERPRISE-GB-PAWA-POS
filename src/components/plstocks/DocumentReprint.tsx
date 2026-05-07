import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Printer, Search, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";

interface DocumentRecord {
  id: string;
  document_number: string;
  document_type: string;
  date: string;
  total_amount: number;
  status: string;
  supplier_name: string | null;
  source_table: 'invoices' | 'stock_adjustments';
  created_at: string;
}

export const DocumentReprint: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");

  useEffect(() => {
    fetchDocuments();
  }, [selectedCompany]);

  const fetchDocuments = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      // Fetch invoices (GRN, GRT, Orders)
      const { data: invoicesData, error: invErr } = await supabase
        .from('invoices')
        .select(`id, invoice_number, invoice_date, total_amount, status, created_at, supplier:suppliers(name)`)
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(200);

      if (invErr) throw invErr;

      const invoiceDocs: DocumentRecord[] = (invoicesData || []).map((inv: any) => {
        let docType = 'OTHER';
        if (inv.invoice_number?.startsWith('GRN')) docType = 'GRN';
        else if (inv.invoice_number?.startsWith('GRT')) docType = 'GRT';
        else if (inv.invoice_number?.startsWith('PO') || inv.invoice_number?.startsWith('SO')) docType = 'ORDER';
        return {
          id: inv.id,
          document_number: inv.invoice_number,
          document_type: docType,
          date: inv.invoice_date,
          total_amount: inv.total_amount || 0,
          status: inv.status || 'pending',
          supplier_name: inv.supplier?.name || null,
          source_table: 'invoices' as const,
          created_at: inv.created_at,
        };
      });

      // Fetch stock adjustments
      const { data: adjData, error: adjErr } = await supabase
        .from('stock_adjustments')
        .select('id, adjustment_type, quantity, reason, notes, created_at, product_id')
        .eq('company_id', selectedCompany.id)
        .order('created_at', { ascending: false })
        .limit(200);

      if (adjErr) throw adjErr;

      const adjDocs: DocumentRecord[] = (adjData || []).map((adj: any, idx: number) => ({
        id: adj.id,
        document_number: `ADJ-${String(idx + 1).padStart(5, '0')}`,
        document_type: 'ADJUSTMENT',
        date: adj.created_at?.split('T')[0] || '',
        total_amount: adj.quantity,
        status: 'completed',
        supplier_name: null,
        source_table: 'stock_adjustments' as const,
        created_at: adj.created_at,
      }));

      setDocuments([...invoiceDocs, ...adjDocs].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast({ title: "ERROR", description: "Failed to fetch documents", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.document_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.supplier_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterType === 'all') return matchesSearch;
    return doc.document_type.toLowerCase() === filterType && matchesSearch;
  });

  const handlePrint = async (doc: DocumentRecord) => {
    if (doc.source_table === 'invoices') {
      const { data: items } = await supabase
        .from('invoice_items')
        .select(`quantity, unit_price, total_price, product:products(name, code)`)
        .eq('invoice_id', doc.id);

      printInvoiceDocument(doc, items || []);
    } else {
      // Print adjustment
      const { data: adj } = await supabase
        .from('stock_adjustments')
        .select('*')
        .eq('id', doc.id)
        .single();

      if (adj) {
        const { data: product } = await supabase
          .from('products')
          .select('name, code')
          .eq('id', adj.product_id)
          .single();

        printAdjustmentDocument(doc, adj, product);
      }
    }
  };

  const printInvoiceDocument = (doc: DocumentRecord, items: any[]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) { toast({ title: "ERROR", description: "Pop-up blocked", variant: "destructive" }); return; }

    const docTitle = doc.document_type === 'GRN' ? 'GOODS RECEIVED NOTE' : 
                     doc.document_type === 'GRT' ? 'GOODS RETURN NOTE' : 
                     doc.document_type === 'ORDER' ? (doc.document_number?.startsWith('SO') ? 'SALES ORDER' : 'PURCHASE ORDER') : 'DOCUMENT';

    const companyData = selectedCompany as any;
    const html = `<!DOCTYPE html><html><head><title>${doc.document_number}</title>
      <style>@page{margin:10mm}body{font-family:Arial,sans-serif;font-size:12px}.header{text-align:center;border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:15px}.company-name{font-size:18px;font-weight:bold}.doc-title{font-size:14px;font-weight:bold;margin-top:10px}.doc-info{display:flex;justify-content:space-between;margin-bottom:15px}.info-label{color:#666;font-size:10px}table{width:100%;border-collapse:collapse;margin-bottom:15px}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left;font-size:11px}th{background:#f5f5f5;font-weight:bold}.text-right{text-align:right}.total-row{font-weight:bold;background:#f5f5f5}.footer{margin-top:20px;font-size:10px;color:#666;text-align:center}</style>
      </head><body>
      <div class="header"><div class="company-name">${companyData?.name || 'COMPANY'}</div>
      ${companyData?.pin_number ? `<div>PIN: ${companyData.pin_number}</div>` : ''}
      ${companyData?.customer_service_phone ? `<div>Tel: ${companyData.customer_service_phone}</div>` : ''}
      <div class="doc-title">${docTitle}</div></div>
      <div class="doc-info"><div><div><span class="info-label">Document No:</span> ${doc.document_number}</div><div><span class="info-label">Date:</span> ${format(new Date(doc.date), 'dd MMM yyyy')}</div></div>
      <div><div><span class="info-label">Supplier:</span> ${doc.supplier_name || 'N/A'}</div><div><span class="info-label">Status:</span> ${doc.status.toUpperCase()}</div></div></div>
      <table><thead><tr><th>#</th><th>Item Code</th><th>Description</th><th class="text-right">Qty</th><th class="text-right">Unit Price</th><th class="text-right">Total</th></tr></thead>
      <tbody>${items.map((item: any, idx: number) => `<tr><td>${idx+1}</td><td>${item.product?.code||'N/A'}</td><td>${item.product?.name||'N/A'}</td><td class="text-right">${item.quantity}</td><td class="text-right">${item.unit_price?.toFixed(2)||'0.00'}</td><td class="text-right">${item.total_price?.toFixed(2)||'0.00'}</td></tr>`).join('')}
      <tr class="total-row"><td colspan="5" class="text-right">GRAND TOTAL</td><td class="text-right">KES ${doc.total_amount?.toLocaleString()||'0'}</td></tr></tbody></table>
      <div class="footer">Printed on ${format(new Date(), 'dd MMM yyyy HH:mm')}</div>
      <script>window.onload=function(){window.print();}</script></body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const printAdjustmentDocument = (doc: DocumentRecord, adj: any, product: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) { toast({ title: "ERROR", description: "Pop-up blocked", variant: "destructive" }); return; }

    const companyData = selectedCompany as any;
    const html = `<!DOCTYPE html><html><head><title>${doc.document_number}</title>
      <style>@page{margin:10mm}body{font-family:Arial,sans-serif;font-size:12px}.header{text-align:center;border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:15px}.company-name{font-size:18px;font-weight:bold}.doc-title{font-size:14px;font-weight:bold;margin-top:10px}table{width:100%;border-collapse:collapse;margin:15px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:11px}th{background:#f5f5f5}.footer{margin-top:20px;font-size:10px;color:#666;text-align:center}</style>
      </head><body>
      <div class="header"><div class="company-name">${companyData?.name || 'COMPANY'}</div><div class="doc-title">STOCK ADJUSTMENT</div></div>
      <table><tr><th>Field</th><th>Value</th></tr>
      <tr><td>Document No.</td><td>${doc.document_number}</td></tr>
      <tr><td>Date</td><td>${format(new Date(adj.created_at), 'dd MMM yyyy HH:mm')}</td></tr>
      <tr><td>Product</td><td>${product?.name || 'N/A'} (${product?.code || 'N/A'})</td></tr>
      <tr><td>Type</td><td>${adj.adjustment_type?.toUpperCase()}</td></tr>
      <tr><td>Quantity</td><td>${adj.quantity}</td></tr>
      <tr><td>Reason</td><td>${adj.reason || 'N/A'}</td></tr>
      <tr><td>Notes</td><td>${adj.notes || 'N/A'}</td></tr></table>
      <div class="footer">Printed on ${format(new Date(), 'dd MMM yyyy HH:mm')}</div>
      <script>window.onload=function(){window.print();}</script></body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const getTypeBadgeVariant = (type: string) => {
    switch(type) {
      case 'GRN': return 'default';
      case 'GRT': return 'destructive';
      case 'ORDER': return 'secondary';
      case 'ADJUSTMENT': return 'outline';
      default: return 'secondary';
    }
  };

  return (
    <div className="h-full flex flex-col gap-3 p-2">
      <div className="flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold uppercase flex items-center gap-2">
          <FileText className="h-4 w-4" /> REPRINT DOCUMENTS
        </h3>
        <div className="flex items-center gap-2">
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-36 h-8 text-xs uppercase">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="uppercase">ALL TYPES</SelectItem>
              <SelectItem value="grn" className="uppercase">GRN</SelectItem>
              <SelectItem value="grt" className="uppercase">GRT</SelectItem>
              <SelectItem value="order" className="uppercase">ORDERS</SelectItem>
              <SelectItem value="adjustment" className="uppercase">ADJUSTMENTS</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="SEARCH..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-48 h-8 text-xs uppercase pl-7"
            />
          </div>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardContent className="flex-1 overflow-hidden p-0">
          {loading ? (
            <div className="text-center py-8 text-xs uppercase">LOADING DOCUMENTS...</div>
          ) : filteredDocuments.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground uppercase">NO DOCUMENTS FOUND</div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-[10px] uppercase">DOCUMENT NO.</TableHead>
                    <TableHead className="text-[10px] uppercase">TYPE</TableHead>
                    <TableHead className="text-[10px] uppercase">SUPPLIER/INFO</TableHead>
                    <TableHead className="text-[10px] uppercase">DATE</TableHead>
                    <TableHead className="text-[10px] text-right uppercase">AMOUNT/QTY</TableHead>
                    <TableHead className="text-[10px] uppercase">STATUS</TableHead>
                    <TableHead className="text-[10px] w-20 uppercase">ACTION</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocuments.map((doc) => (
                    <TableRow key={`${doc.source_table}-${doc.id}`}>
                      <TableCell className="text-[10px] font-mono font-medium">{doc.document_number}</TableCell>
                      <TableCell className="text-[10px]">
                        <Badge variant={getTypeBadgeVariant(doc.document_type)} className="text-[9px]">
                          {doc.document_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[10px]">{doc.supplier_name || '-'}</TableCell>
                      <TableCell className="text-[10px]">{doc.date ? format(new Date(doc.date), 'dd/MM/yy') : '-'}</TableCell>
                      <TableCell className="text-[10px] text-right font-bold">
                        {doc.source_table === 'invoices' ? `KES ${doc.total_amount?.toLocaleString()}` : doc.total_amount}
                      </TableCell>
                      <TableCell className="text-[10px]">
                        <Badge variant={doc.status === 'processed' ? 'default' : 'secondary'} className="text-[9px] uppercase">
                          {doc.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" className="h-6 text-[10px] uppercase" onClick={() => handlePrint(doc)}>
                          <Printer className="h-3 w-3 mr-1" /> PRINT
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
};