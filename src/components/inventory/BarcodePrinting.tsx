import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Printer, Search, Package, Tag, Settings, Eye, Plus, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Product {
  id: string;
  name: string;
  code: string;
  price: number;
  barcode: string | null;
  expiry_date: string | null;
  batch_number: string | null;
}

interface LabelTemplate {
  id: string;
  name: string;
  width: number;
  height: number;
  showPrice: boolean;
  showName: boolean;
  showCode: boolean;
  showBarcode: boolean;
  showExpiry: boolean;
  fontSize: 'small' | 'medium' | 'large';
}

const defaultTemplates: LabelTemplate[] = [
  {
    id: 'standard',
    name: 'Standard Label (50x30mm)',
    width: 50,
    height: 30,
    showPrice: true,
    showName: true,
    showCode: true,
    showBarcode: true,
    showExpiry: false,
    fontSize: 'small'
  },
  {
    id: 'price-tag',
    name: 'Price Tag (40x25mm)',
    width: 40,
    height: 25,
    showPrice: true,
    showName: true,
    showCode: false,
    showBarcode: true,
    showExpiry: false,
    fontSize: 'medium'
  },
  {
    id: 'shelf-label',
    name: 'Shelf Label (60x40mm)',
    width: 60,
    height: 40,
    showPrice: true,
    showName: true,
    showCode: true,
    showBarcode: true,
    showExpiry: true,
    fontSize: 'large'
  }
];

export const BarcodePrinting: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<LabelTemplate>(defaultTemplates[0]);
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplateSettings, setShowTemplateSettings] = useState(false);
  const [customTemplate, setCustomTemplate] = useState<LabelTemplate>({ ...defaultTemplates[0] });
  const printRef = useRef<HTMLDivElement>(null);

  const { toast } = useToast();
  const { selectedCompany } = useAuth();

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchProducts();
    }
  }, [selectedCompany]);

  const fetchProducts = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, code, price, barcode, expiry_date, batch_number')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
      toast({
        title: "Error",
        description: "Failed to fetch products",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleProduct = (productId: string) => {
    const newSelected = new Map(selectedProducts);
    if (newSelected.has(productId)) {
      newSelected.delete(productId);
    } else {
      newSelected.set(productId, 1);
    }
    setSelectedProducts(newSelected);
  };

  const updateLabelCount = (productId: string, delta: number) => {
    const newSelected = new Map(selectedProducts);
    const current = newSelected.get(productId) || 0;
    const newCount = Math.max(0, current + delta);
    if (newCount === 0) {
      newSelected.delete(productId);
    } else {
      newSelected.set(productId, newCount);
    }
    setSelectedProducts(newSelected);
  };

  const selectAll = () => {
    const newSelected = new Map<string, number>();
    filteredProducts.forEach(p => newSelected.set(p.id, 1));
    setSelectedProducts(newSelected);
  };

  const clearSelection = () => {
    setSelectedProducts(new Map());
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const generateBarcode = (code: string) => {
    // Simple barcode representation using CSS
    const binaryCode = code.split('').map(c => c.charCodeAt(0) % 2);
    return binaryCode;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({
        title: "Error",
        description: "Pop-up blocked. Please allow pop-ups to print labels.",
        variant: "destructive",
      });
      return;
    }

    const labels: string[] = [];
    selectedProducts.forEach((count, productId) => {
      const product = products.find(p => p.id === productId);
      if (product) {
        for (let i = 0; i < count; i++) {
          labels.push(generateLabelHTML(product));
        }
      }
    });

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Barcode Labels</title>
        <style>
          @page { margin: 5mm; }
          body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
          .labels-container {
            display: flex;
            flex-wrap: wrap;
            gap: 2mm;
          }
          .label {
            width: ${selectedTemplate.width}mm;
            height: ${selectedTemplate.height}mm;
            border: 0.5px solid #ddd;
            padding: 2mm;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            page-break-inside: avoid;
          }
          .label-name {
            font-size: ${selectedTemplate.fontSize === 'small' ? '8px' : selectedTemplate.fontSize === 'medium' ? '10px' : '12px'};
            font-weight: bold;
            text-overflow: ellipsis;
            overflow: hidden;
            white-space: nowrap;
          }
          .label-code { font-size: 7px; color: #666; font-family: monospace; }
          .label-price { font-size: ${selectedTemplate.fontSize === 'small' ? '10px' : selectedTemplate.fontSize === 'medium' ? '14px' : '16px'}; font-weight: bold; }
          .label-expiry { font-size: 6px; color: #888; }
          .barcode {
            display: flex;
            justify-content: center;
            align-items: center;
            height: 15px;
          }
          .barcode-bar { height: 15px; }
          .barcode-text { font-size: 6px; text-align: center; font-family: monospace; }
        </style>
      </head>
      <body>
        <div class="labels-container">
          ${labels.join('')}
        </div>
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const generateLabelHTML = (product: Product) => {
    const barcodeBars = generateBarcode(product.code);
    
    return `
      <div class="label">
        ${selectedTemplate.showName ? `<div class="label-name">${product.name}</div>` : ''}
        ${selectedTemplate.showCode ? `<div class="label-code">${product.code}</div>` : ''}
        ${selectedTemplate.showBarcode ? `
          <div class="barcode">
            ${barcodeBars.map(b => `<div class="barcode-bar" style="width:${b ? '2px' : '1px'}; background:${b ? '#000' : '#fff'}"></div>`).join('')}
          </div>
          <div class="barcode-text">${product.barcode || product.code}</div>
        ` : ''}
        ${selectedTemplate.showPrice ? `<div class="label-price">KES ${product.price.toFixed(2)}</div>` : ''}
        ${selectedTemplate.showExpiry && product.expiry_date ? `<div class="label-expiry">Exp: ${new Date(product.expiry_date).toLocaleDateString()}</div>` : ''}
      </div>
    `;
  };

  const totalLabels = Array.from(selectedProducts.values()).reduce((sum, count) => sum + count, 0);

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading...</div>;
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 w-64 h-9"
            />
          </div>
          <Select 
            value={selectedTemplate.id} 
            onValueChange={(v) => setSelectedTemplate(defaultTemplates.find(t => t.id === v) || defaultTemplates[0])}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select template" />
            </SelectTrigger>
            <SelectContent>
              {defaultTemplates.map(t => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => setShowTemplateSettings(true)}>
            <Settings className="h-4 w-4 mr-1" /> Customize
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="px-3 py-1">
            <Tag className="h-3 w-3 mr-1" /> {totalLabels} labels
          </Badge>
          <Button variant="outline" size="sm" onClick={selectAll}>Select All</Button>
          <Button variant="outline" size="sm" onClick={clearSelection}>Clear</Button>
          <Button variant="outline" size="sm" onClick={() => setShowPreview(true)} disabled={totalLabels === 0}>
            <Eye className="h-4 w-4 mr-1" /> Preview
          </Button>
          <Button size="sm" onClick={handlePrint} disabled={totalLabels === 0}>
            <Printer className="h-4 w-4 mr-1" /> Print ({totalLabels})
          </Button>
        </div>
      </div>

      {/* Products Table */}
      <Card className="flex-1 flex flex-col">
        <CardContent className="flex-1 overflow-hidden p-0">
          <div className="overflow-auto h-full">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="w-12"></TableHead>
                  <TableHead className="text-xs">Code</TableHead>
                  <TableHead className="text-xs">Product Name</TableHead>
                  <TableHead className="text-xs text-right">Price</TableHead>
                  <TableHead className="text-xs">Barcode</TableHead>
                  <TableHead className="text-xs text-center">Labels</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => {
                  const isSelected = selectedProducts.has(product.id);
                  const labelCount = selectedProducts.get(product.id) || 0;
                  return (
                    <TableRow key={product.id} className={isSelected ? 'bg-muted/50' : ''}>
                      <TableCell>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleProduct(product.id)}
                        />
                      </TableCell>
                      <TableCell className="text-xs font-mono">{product.code}</TableCell>
                      <TableCell className="text-xs font-medium">{product.name}</TableCell>
                      <TableCell className="text-xs text-right">KES {product.price.toFixed(2)}</TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {product.barcode || product.code}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => updateLabelCount(product.id, -1)}
                            disabled={!isSelected}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center text-sm font-medium">{labelCount}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => updateLabelCount(product.id, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Label Preview</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-2 p-4" ref={printRef}>
            {Array.from(selectedProducts.entries()).map(([productId, count]) => {
              const product = products.find(p => p.id === productId);
              if (!product) return null;
              return Array.from({ length: Math.min(count, 4) }).map((_, i) => (
                <div
                  key={`${productId}-${i}`}
                  className="border rounded p-2 text-center"
                  style={{ width: `${selectedTemplate.width}mm`, minHeight: `${selectedTemplate.height}mm` }}
                >
                  {selectedTemplate.showName && (
                    <p className="text-xs font-bold truncate">{product.name}</p>
                  )}
                  {selectedTemplate.showCode && (
                    <p className="text-[10px] text-muted-foreground font-mono">{product.code}</p>
                  )}
                  {selectedTemplate.showBarcode && (
                    <div className="flex justify-center my-1">
                      <div className="flex">
                        {generateBarcode(product.code).map((b, idx) => (
                          <div
                            key={idx}
                            className="h-4"
                            style={{
                              width: b ? '2px' : '1px',
                              backgroundColor: b ? '#000' : '#fff'
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {selectedTemplate.showPrice && (
                    <p className="text-sm font-bold">KES {product.price.toFixed(2)}</p>
                  )}
                  {selectedTemplate.showExpiry && product.expiry_date && (
                    <p className="text-[8px] text-muted-foreground">
                      Exp: {new Date(product.expiry_date).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ));
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPreview(false)}>Close</Button>
            <Button onClick={handlePrint}>
              <Printer className="h-4 w-4 mr-1" /> Print All ({totalLabels})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Template Settings Dialog */}
      <Dialog open={showTemplateSettings} onOpenChange={setShowTemplateSettings}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Label Template Settings</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Width (mm)</Label>
                <Input
                  type="number"
                  value={customTemplate.width}
                  onChange={(e) => setCustomTemplate({...customTemplate, width: parseInt(e.target.value) || 50})}
                />
              </div>
              <div>
                <Label className="text-xs">Height (mm)</Label>
                <Input
                  type="number"
                  value={customTemplate.height}
                  onChange={(e) => setCustomTemplate({...customTemplate, height: parseInt(e.target.value) || 30})}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Font Size</Label>
              <Select value={customTemplate.fontSize} onValueChange={(v: any) => setCustomTemplate({...customTemplate, fontSize: v})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="small">Small</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="large">Large</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Show Elements</Label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={customTemplate.showName}
                    onCheckedChange={(c) => setCustomTemplate({...customTemplate, showName: !!c})}
                  />
                  <span className="text-sm">Product Name</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={customTemplate.showCode}
                    onCheckedChange={(c) => setCustomTemplate({...customTemplate, showCode: !!c})}
                  />
                  <span className="text-sm">Product Code</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={customTemplate.showPrice}
                    onCheckedChange={(c) => setCustomTemplate({...customTemplate, showPrice: !!c})}
                  />
                  <span className="text-sm">Price</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={customTemplate.showBarcode}
                    onCheckedChange={(c) => setCustomTemplate({...customTemplate, showBarcode: !!c})}
                  />
                  <span className="text-sm">Barcode</span>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={customTemplate.showExpiry}
                    onCheckedChange={(c) => setCustomTemplate({...customTemplate, showExpiry: !!c})}
                  />
                  <span className="text-sm">Expiry Date</span>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTemplateSettings(false)}>Cancel</Button>
            <Button onClick={() => {
              setSelectedTemplate({...customTemplate, id: 'custom', name: 'Custom Template'});
              setShowTemplateSettings(false);
            }}>Apply</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BarcodePrinting;
