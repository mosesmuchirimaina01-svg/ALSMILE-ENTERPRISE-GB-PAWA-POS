import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { 
  Building2, Plus, Edit, Trash2, Calendar, Database, Eye, 
  Power, PowerOff, Upload, Image, Phone, Hash, RefreshCw,
  Key, Users, Settings, AlertTriangle, CheckCircle, Smartphone
} from "lucide-react";
import { MpesaConfiguration } from "./MpesaConfiguration";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

type Company = {
  id: string;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  subscription_type: string;
  expiry_date: string;
  status: string;
  database_name: string;
  created_at: string;
  last_payment: string;
  is_active: boolean;
  pin_number?: string;
  customer_service_phone?: string;
  logo_url?: string;
  currency?: string;
  timezone?: string;
  tax_rate?: number;
  maintenance_mode?: boolean;
  grace_period_days?: number;
  trial_ends_at?: string;
};

export const EnhancedCompanyManagement: React.FC = () => {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  
  const [newCompany, setNewCompany] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    subscription_type: "basic",
    subscription_months: 12,
    pin_number: "",
    customer_service_phone: "",
    currency: "KES",
    timezone: "Africa/Nairobi",
    tax_rate: 16,
    business_type: "",
  });

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setCompanies(data || []);
    } catch (error) {
      console.error('Error loading companies:', error);
      toast({
        title: "ERROR",
        description: "Failed to load companies",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast({
          title: "INVALID FILE",
          description: "Please select an image file",
          variant: "destructive",
        });
        return;
      }
      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "FILE TOO LARGE",
          description: "Logo must be less than 2MB",
          variant: "destructive",
        });
        return;
      }
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const uploadLogo = async (companyId: string): Promise<string | null> => {
    if (!logoFile) return null;
    
    try {
      const fileExt = logoFile.name.split('.').pop();
      const filePath = `company-logos/${companyId}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('item-images')
        .upload(filePath, logoFile, { upsert: true });
      
      if (uploadError) throw uploadError;
      
      const { data: { publicUrl } } = supabase.storage
        .from('item-images')
        .getPublicUrl(filePath);
      
      return publicUrl;
    } catch (error) {
      console.error('Error uploading logo:', error);
      return null;
    }
  };

  const handleCreateCompany = async () => {
    if (!newCompany.name || !newCompany.email || !newCompany.phone || !newCompany.business_type) {
      toast({
        title: "VALIDATION ERROR",
        description: "Please fill in all required fields including BUSINESS TYPE",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-company', {
        body: { 
          company: {
            ...newCompany,
            logo_url: null // Will be updated after creation
          }
        }
      });

      if (error || !data?.success) {
        throw new Error(data?.error || 'Failed to create company');
      }

      // Upload logo if provided
      if (logoFile && data.company?.id) {
        const logoUrl = await uploadLogo(data.company.id);
        if (logoUrl) {
          await supabase
            .from('companies')
            .update({ logo_url: logoUrl })
            .eq('id', data.company.id);
        }
      }

      toast({
        title: "✅ COMPANY CREATED",
        description: `${newCompany.name} created successfully`,
      });
      
      setShowCreateDialog(false);
      resetForm();
      loadCompanies();
    } catch (error: any) {
      toast({
        title: "❌ ERROR",
        description: error.message || "Failed to create company",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateCompany = async () => {
    if (!editingCompany) return;

    setIsLoading(true);
    try {
      let logoUrl = editingCompany.logo_url;
      
      // Upload new logo if provided
      if (logoFile) {
        const newLogoUrl = await uploadLogo(editingCompany.id);
        if (newLogoUrl) logoUrl = newLogoUrl;
      }

      const { error } = await supabase
        .from('companies')
        .update({
          name: editingCompany.name,
          contact_person: editingCompany.contact_person,
          email: editingCompany.email,
          phone: editingCompany.phone,
          address: editingCompany.address,
          pin_number: editingCompany.pin_number,
          customer_service_phone: editingCompany.customer_service_phone,
          logo_url: logoUrl,
          currency: editingCompany.currency,
          timezone: editingCompany.timezone,
          tax_rate: editingCompany.tax_rate,
          maintenance_mode: editingCompany.maintenance_mode,
        })
        .eq('id', editingCompany.id);

      if (error) throw error;

      toast({
        title: "✅ COMPANY UPDATED",
        description: `${editingCompany.name} updated successfully`,
      });
      
      setEditingCompany(null);
      loadCompanies();
    } catch (error: any) {
      toast({
        title: "❌ ERROR",
        description: error.message || "Failed to update company",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (companyId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('companies')
        .update({ 
          status: newStatus,
          is_active: newStatus === 'active'
        })
        .eq('id', companyId);

      if (error) throw error;

      toast({
        title: "STATUS UPDATED",
        description: `Company status changed to ${newStatus.toUpperCase()}`,
      });
      
      loadCompanies();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to update status",
        variant: "destructive",
      });
    }
  };

  const handleDeleteCompany = async (companyId: string, companyName: string) => {
    if (!confirm(`Are you sure you want to delete ${companyName}? This action cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('companies')
        .delete()
        .eq('id', companyId);

      if (error) throw error;

      toast({
        title: "COMPANY DELETED",
        description: `${companyName} has been removed`,
      });
      
      loadCompanies();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to delete company",
        variant: "destructive",
      });
    }
  };

  const handleExtendSubscription = async (companyId: string, months: number) => {
    try {
      const company = companies.find(c => c.id === companyId);
      if (!company) return;

      const currentExpiry = new Date(company.expiry_date);
      const newExpiry = new Date(currentExpiry);
      newExpiry.setMonth(newExpiry.getMonth() + months);

      const { error } = await supabase
        .from('companies')
        .update({ 
          expiry_date: newExpiry.toISOString().split('T')[0],
          status: 'active',
          is_active: true,
          last_payment: new Date().toISOString().split('T')[0]
        })
        .eq('id', companyId);

      if (error) throw error;

      // Audit log the extension
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (currentUser) {
        await supabase.from('audit_logs').insert({
          user_id: currentUser.id,
          action: 'EXTEND_SUBSCRIPTION',
          entity_type: 'company',
          entity_id: companyId,
          company_id: companyId,
          new_values: {
            months_extended: months,
            new_expiry_date: newExpiry.toISOString().split('T')[0],
            extended_at: new Date().toISOString(),
          },
        });
      }

      toast({
        title: "SUBSCRIPTION EXTENDED",
        description: `Extended by ${months} months. New expiry: ${newExpiry.toISOString().split('T')[0]}`,
      });
      
      loadCompanies();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to extend subscription",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setNewCompany({
      name: "",
      contact_person: "",
      email: "",
      phone: "",
      address: "",
      subscription_type: "basic",
      subscription_months: 12,
      pin_number: "",
      customer_service_phone: "",
      currency: "KES",
      timezone: "Africa/Nairobi",
      tax_rate: 16,
      business_type: "",
    });
    setLogoFile(null);
    setLogoPreview('');
  };

  const getStatusBadge = (status: string, isActive: boolean) => {
    if (!isActive || status === 'suspended') {
      return <Badge variant="secondary" className="text-[10px]">SUSPENDED</Badge>;
    }
    if (status === 'expired') {
      return <Badge variant="destructive" className="text-[10px]">EXPIRED</Badge>;
    }
    return <Badge className="bg-green-500 text-[10px]">ACTIVE</Badge>;
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
          <Building2 className="h-4 w-4" />
          COMPANY MANAGEMENT
        </h2>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" onClick={loadCompanies} disabled={isLoading}>
            <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            REFRESH
          </Button>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3 w-3 mr-1" />
                NEW COMPANY
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-sm uppercase font-bold">CREATE NEW COMPANY</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {/* Basic Info */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs uppercase font-semibold">COMPANY NAME *</Label>
                    <Input
                      value={newCompany.name}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, name: e.target.value }))}
                      className="text-xs h-8"
                      placeholder="ABC Store Ltd"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">PIN/REG NUMBER</Label>
                    <Input
                      value={newCompany.pin_number}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, pin_number: e.target.value }))}
                      className="text-xs h-8"
                      placeholder="P051234567X"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs uppercase font-semibold">CONTACT PERSON *</Label>
                    <Input
                      value={newCompany.contact_person}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, contact_person: e.target.value }))}
                      className="text-xs h-8"
                      placeholder="John Doe"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">CUSTOMER SERVICE PHONE</Label>
                    <Input
                      value={newCompany.customer_service_phone}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, customer_service_phone: e.target.value }))}
                      className="text-xs h-8"
                      placeholder="+254 700 000 000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs uppercase font-semibold">EMAIL *</Label>
                    <Input
                      type="email"
                      value={newCompany.email}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, email: e.target.value }))}
                      className="text-xs h-8"
                      placeholder="admin@company.com"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">PHONE *</Label>
                    <Input
                      value={newCompany.phone}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, phone: e.target.value }))}
                      className="text-xs h-8"
                      placeholder="+254700000000"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs uppercase font-semibold">ADDRESS</Label>
                  <Textarea
                    value={newCompany.address}
                    onChange={(e) => setNewCompany(prev => ({ ...prev, address: e.target.value }))}
                    className="text-xs min-h-[60px]"
                    placeholder="123 Main Street, Nairobi"
                  />
                </div>

                {/* Logo Upload */}
                <div>
                  <Label className="text-xs uppercase font-semibold">COMPANY LOGO (OPTIONAL)</Label>
                  <div className="flex items-center gap-3 mt-1">
                    <div className="flex-1">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        className="text-xs h-8"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Max 2MB. Will appear on all printed documents.</p>
                    </div>
                    {logoPreview && (
                      <img 
                        src={logoPreview} 
                        alt="Logo preview" 
                        className="h-12 w-12 object-contain border rounded"
                      />
                    )}
                  </div>
                </div>

                {/* Industry / Business Type */}
                <div>
                  <Label className="text-xs uppercase font-semibold">BUSINESS TYPE (INDUSTRY) *</Label>
                  <Select
                    value={newCompany.business_type}
                    onValueChange={(value) => setNewCompany(prev => ({ ...prev, business_type: value }))}
                  >
                    <SelectTrigger className="text-xs h-8">
                      <SelectValue placeholder="SELECT INDUSTRY..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="chemist">CHEMIST / PHARMACY</SelectItem>
                      <SelectItem value="liquor">LIQUOR STORE</SelectItem>
                      <SelectItem value="agrovet">AGROVET</SelectItem>
                      <SelectItem value="retail">RETAIL SHOP</SelectItem>
                      <SelectItem value="electronics">ELECTRONICS SHOP</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Auto-loads industry product catalogue (quantity = 0). Use STOCK IN to add inventory.
                  </p>
                </div>

                {/* Subscription */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs uppercase font-semibold">SUBSCRIPTION</Label>
                    <Select 
                      value={newCompany.subscription_type} 
                      onValueChange={(value) => setNewCompany(prev => ({ ...prev, subscription_type: value }))}
                    >
                      <SelectTrigger className="text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="basic">BASIC</SelectItem>
                        <SelectItem value="premium">PREMIUM</SelectItem>
                        <SelectItem value="enterprise">ENTERPRISE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">PERIOD</Label>
                    <Select 
                      value={newCompany.subscription_months.toString()} 
                      onValueChange={(value) => setNewCompany(prev => ({ ...prev, subscription_months: parseInt(value) }))}
                    >
                      <SelectTrigger className="text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 MONTH</SelectItem>
                        <SelectItem value="3">3 MONTHS</SelectItem>
                        <SelectItem value="6">6 MONTHS</SelectItem>
                        <SelectItem value="12">12 MONTHS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">TAX RATE %</Label>
                    <Input
                      type="number"
                      value={newCompany.tax_rate}
                      onChange={(e) => setNewCompany(prev => ({ ...prev, tax_rate: parseFloat(e.target.value) || 0 }))}
                      className="text-xs h-8"
                    />
                  </div>
                </div>
              </div>
              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => { setShowCreateDialog(false); resetForm(); }} size="sm">
                  CANCEL
                </Button>
                <Button onClick={handleCreateCompany} disabled={isLoading} size="sm">
                  {isLoading ? <RefreshCw className="h-3 w-3 animate-spin mr-1" /> : <Database className="h-3 w-3 mr-1" />}
                  CREATE COMPANY
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-2">
        <Card>
          <CardContent className="p-2">
            <div className="text-center">
              <div className="text-lg font-bold">{companies.length}</div>
              <div className="text-[10px] text-muted-foreground uppercase">TOTAL</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <div className="text-center">
              <div className="text-lg font-bold text-green-600">
                {companies.filter(c => c.status === 'active' && c.is_active).length}
              </div>
              <div className="text-[10px] text-muted-foreground uppercase">ACTIVE</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <div className="text-center">
              <div className="text-lg font-bold text-red-600">
                {companies.filter(c => c.status === 'expired').length}
              </div>
              <div className="text-[10px] text-muted-foreground uppercase">EXPIRED</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2">
            <div className="text-center">
              <div className="text-lg font-bold text-yellow-600">
                {companies.filter(c => c.status === 'suspended' || !c.is_active).length}
              </div>
              <div className="text-[10px] text-muted-foreground uppercase">SUSPENDED</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Companies Table */}
      <Card>
        <CardContent className="p-2">
          <div className="overflow-auto max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow className="text-[10px]">
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">COMPANY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">PIN</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">CONTACT</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">PLAN</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">EXPIRY</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">STATUS</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {companies.map((company) => (
                  <TableRow key={company.id} className="text-[11px]">
                    <TableCell className="py-1">
                      <div className="flex items-center gap-2">
                        {company.logo_url ? (
                          <img 
                            src={company.logo_url} 
                            alt="" 
                            className="h-6 w-6 object-contain rounded"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                        ) : (
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                        )}
                        <div>
                          <div className="font-medium">{company.name}</div>
                          <div className="text-[10px] text-muted-foreground">{company.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-1 text-[10px]">{company.pin_number || '-'}</TableCell>
                    <TableCell className="py-1">
                      <div className="text-[10px]">{company.contact_person}</div>
                      <div className="text-[10px] text-muted-foreground">{company.phone}</div>
                    </TableCell>
                    <TableCell className="py-1">
                      <Badge variant="outline" className="text-[10px] uppercase">
                        {company.subscription_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-1 text-[10px]">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {company.expiry_date}
                      </div>
                    </TableCell>
                    <TableCell className="py-1">
                      {getStatusBadge(company.status, company.is_active)}
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex gap-1">
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0"
                          onClick={() => { setSelectedCompany(company); setShowDetailsDialog(true); }}
                        >
                          <Eye className="h-3 w-3" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0"
                          onClick={() => { setEditingCompany(company); setLogoPreview(company.logo_url || ''); }}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        {company.status === 'active' ? (
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-6 w-6 p-0 text-yellow-600"
                            onClick={() => handleStatusChange(company.id, 'suspended')}
                          >
                            <PowerOff className="h-3 w-3" />
                          </Button>
                        ) : (
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-6 w-6 p-0 text-green-600"
                            onClick={() => handleStatusChange(company.id, 'active')}
                          >
                            <Power className="h-3 w-3" />
                          </Button>
                        )}
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="h-6 text-[10px] px-2"
                          onClick={() => handleExtendSubscription(company.id, 1)}
                        >
                          +1M
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0 text-destructive"
                          onClick={() => handleDeleteCompany(company.id, company.name)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {companies.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      NO COMPANIES FOUND
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Company Dialog */}
      <Dialog open={!!editingCompany} onOpenChange={() => { setEditingCompany(null); setLogoPreview(''); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase font-bold">EDIT COMPANY</DialogTitle>
          </DialogHeader>
          {editingCompany && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs uppercase font-semibold">COMPANY NAME</Label>
                  <Input
                    value={editingCompany.name}
                    onChange={(e) => setEditingCompany({ ...editingCompany, name: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
                <div>
                  <Label className="text-xs uppercase font-semibold">PIN/REG NUMBER</Label>
                  <Input
                    value={editingCompany.pin_number || ''}
                    onChange={(e) => setEditingCompany({ ...editingCompany, pin_number: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs uppercase font-semibold">CONTACT PERSON</Label>
                  <Input
                    value={editingCompany.contact_person}
                    onChange={(e) => setEditingCompany({ ...editingCompany, contact_person: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
                <div>
                  <Label className="text-xs uppercase font-semibold">CUSTOMER SERVICE PHONE</Label>
                  <Input
                    value={editingCompany.customer_service_phone || ''}
                    onChange={(e) => setEditingCompany({ ...editingCompany, customer_service_phone: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs uppercase font-semibold">EMAIL</Label>
                  <Input
                    type="email"
                    value={editingCompany.email}
                    onChange={(e) => setEditingCompany({ ...editingCompany, email: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
                <div>
                  <Label className="text-xs uppercase font-semibold">PHONE</Label>
                  <Input
                    value={editingCompany.phone}
                    onChange={(e) => setEditingCompany({ ...editingCompany, phone: e.target.value })}
                    className="text-xs h-8"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs uppercase font-semibold">ADDRESS</Label>
                <Textarea
                  value={editingCompany.address || ''}
                  onChange={(e) => setEditingCompany({ ...editingCompany, address: e.target.value })}
                  className="text-xs min-h-[60px]"
                />
              </div>

              <div>
                <Label className="text-xs uppercase font-semibold">LOGO</Label>
                <div className="flex items-center gap-3 mt-1">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="text-xs h-8 flex-1"
                  />
                  {(logoPreview || editingCompany.logo_url) && (
                    <img 
                      src={logoPreview || editingCompany.logo_url || ''} 
                      alt="Logo" 
                      className="h-12 w-12 object-contain border rounded"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-muted rounded">
                <div>
                  <Label className="text-xs uppercase font-semibold">MAINTENANCE MODE</Label>
                  <p className="text-[10px] text-muted-foreground">Temporarily disable access for all users</p>
                </div>
                <Switch
                  checked={editingCompany.maintenance_mode || false}
                  onCheckedChange={(checked) => setEditingCompany({ ...editingCompany, maintenance_mode: checked })}
                />
              </div>

              {/* M-Pesa Configuration Section */}
              <MpesaConfiguration 
                companyId={editingCompany.id} 
                companyName={editingCompany.name}
                onSave={() => loadCompanies()}
              />
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setEditingCompany(null); setLogoPreview(''); }} size="sm">
              CANCEL
            </Button>
            <Button onClick={handleUpdateCompany} disabled={isLoading} size="sm">
              {isLoading ? <RefreshCw className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
              SAVE CHANGES
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Company Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase font-bold">COMPANY DETAILS</DialogTitle>
          </DialogHeader>
          {selectedCompany && (
            <div className="space-y-3">
              {selectedCompany.logo_url && (
                <div className="flex justify-center">
                  <img 
                    src={selectedCompany.logo_url} 
                    alt="Logo" 
                    className="h-16 max-w-[200px] object-contain"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="font-semibold">NAME:</div>
                <div>{selectedCompany.name}</div>
                <div className="font-semibold">PIN:</div>
                <div>{selectedCompany.pin_number || '-'}</div>
                <div className="font-semibold">EMAIL:</div>
                <div>{selectedCompany.email}</div>
                <div className="font-semibold">PHONE:</div>
                <div>{selectedCompany.phone}</div>
                <div className="font-semibold">SERVICE TEL:</div>
                <div>{selectedCompany.customer_service_phone || '-'}</div>
                <div className="font-semibold">ADDRESS:</div>
                <div>{selectedCompany.address || '-'}</div>
                <div className="font-semibold">STATUS:</div>
                <div>{getStatusBadge(selectedCompany.status, selectedCompany.is_active)}</div>
                <div className="font-semibold">SUBSCRIPTION:</div>
                <div className="uppercase">{selectedCompany.subscription_type}</div>
                <div className="font-semibold">EXPIRY:</div>
                <div>{selectedCompany.expiry_date}</div>
                <div className="font-semibold">DATABASE:</div>
                <div className="font-mono text-[10px]">{selectedCompany.database_name}</div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};