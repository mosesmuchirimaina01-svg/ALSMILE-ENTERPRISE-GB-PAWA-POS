import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Megaphone, Plus, Edit, Trash2, RefreshCw, Send, 
  AlertCircle, Info, Bell, Calendar
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

type Announcement = {
  id: string;
  title: string;
  message: string;
  announcement_type: string;
  target_type: string;
  target_company_id: string | null;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  company_name?: string;
};

export const AnnouncementCenter: React.FC = () => {
  const { toast } = useToast();
  const { profile } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [companies, setCompanies] = useState<{id: string; name: string}[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    announcement_type: 'info',
    target_type: 'all',
    target_company_id: '',
    expires_at: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const { data: announcementsData, error: announcementsError } = await supabase
        .from('system_announcements')
        .select('*')
        .order('created_at', { ascending: false });

      if (announcementsError) throw announcementsError;

      const { data: companiesData, error: companiesError } = await supabase
        .from('companies')
        .select('id, name');

      if (companiesError) throw companiesError;

      setCompanies(companiesData || []);

      const enrichedAnnouncements = (announcementsData || []).map(a => ({
        ...a,
        company_name: companiesData?.find(c => c.id === a.target_company_id)?.name || 'ALL'
      }));

      setAnnouncements(enrichedAnnouncements);
    } catch (error) {
      console.error('Error loading announcements:', error);
      toast({
        title: "ERROR",
        description: "Failed to load announcements",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.title || !formData.message) {
      toast({
        title: "VALIDATION ERROR",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const data = {
        title: formData.title,
        message: formData.message,
        announcement_type: formData.announcement_type,
        target_type: formData.target_type,
        target_company_id: formData.target_type === 'company' ? formData.target_company_id : null,
        expires_at: formData.expires_at || null,
        created_by: profile?.user_id,
        is_active: true
      };

      if (editingAnnouncement) {
        const { error } = await supabase
          .from('system_announcements')
          .update(data)
          .eq('id', editingAnnouncement.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('system_announcements')
          .insert(data);
        if (error) throw error;
      }

      toast({
        title: editingAnnouncement ? "ANNOUNCEMENT UPDATED" : "ANNOUNCEMENT SENT",
        description: `Announcement "${formData.title}" has been ${editingAnnouncement ? 'updated' : 'created'}`,
      });

      setShowCreateDialog(false);
      setEditingAnnouncement(null);
      resetForm();
      loadData();
    } catch (error: any) {
      toast({
        title: "ERROR",
        description: error.message || "Failed to save announcement",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this announcement?')) return;

    try {
      const { error } = await supabase
        .from('system_announcements')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "ANNOUNCEMENT DELETED",
        description: "Announcement has been removed",
      });

      loadData();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to delete announcement",
        variant: "destructive",
      });
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('system_announcements')
        .update({ is_active: !currentStatus })
        .eq('id', id);

      if (error) throw error;

      toast({
        title: currentStatus ? "ANNOUNCEMENT HIDDEN" : "ANNOUNCEMENT ACTIVATED",
        description: `Announcement visibility updated`,
      });

      loadData();
    } catch (error) {
      toast({
        title: "ERROR",
        description: "Failed to update announcement",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      message: '',
      announcement_type: 'info',
      target_type: 'all',
      target_company_id: '',
      expires_at: ''
    });
  };

  const getTypeBadge = (type: string) => {
    const config: Record<string, { icon: React.ReactNode; className: string }> = {
      info: { icon: <Info className="h-2 w-2 mr-1" />, className: 'bg-blue-500' },
      warning: { icon: <AlertCircle className="h-2 w-2 mr-1" />, className: 'bg-yellow-500' },
      urgent: { icon: <Bell className="h-2 w-2 mr-1" />, className: 'bg-red-500' },
      update: { icon: <RefreshCw className="h-2 w-2 mr-1" />, className: 'bg-green-500' },
    };
    const { icon, className } = config[type] || config.info;
    return (
      <Badge className={`${className} text-[10px] uppercase`}>
        {icon}
        {type}
      </Badge>
    );
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold flex items-center gap-2 uppercase">
          <Megaphone className="h-4 w-4" />
          ANNOUNCEMENT CENTER
        </h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
            <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            REFRESH
          </Button>
          <Dialog open={showCreateDialog} onOpenChange={(open) => { 
            setShowCreateDialog(open); 
            if (!open) { setEditingAnnouncement(null); resetForm(); }
          }}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3 w-3 mr-1" />
                NEW ANNOUNCEMENT
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="text-sm uppercase font-bold">
                  {editingAnnouncement ? 'EDIT ANNOUNCEMENT' : 'CREATE ANNOUNCEMENT'}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs uppercase font-semibold">TITLE *</Label>
                  <Input
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    className="text-xs h-8"
                    placeholder="Announcement title"
                  />
                </div>
                <div>
                  <Label className="text-xs uppercase font-semibold">MESSAGE *</Label>
                  <Textarea
                    value={formData.message}
                    onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                    className="text-xs min-h-[80px]"
                    placeholder="Announcement message..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs uppercase font-semibold">TYPE</Label>
                    <Select 
                      value={formData.announcement_type} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, announcement_type: value }))}
                    >
                      <SelectTrigger className="text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="info">INFO</SelectItem>
                        <SelectItem value="warning">WARNING</SelectItem>
                        <SelectItem value="urgent">URGENT</SelectItem>
                        <SelectItem value="update">UPDATE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs uppercase font-semibold">TARGET</Label>
                    <Select 
                      value={formData.target_type} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, target_type: value }))}
                    >
                      <SelectTrigger className="text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">ALL COMPANIES</SelectItem>
                        <SelectItem value="company">SPECIFIC COMPANY</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {formData.target_type === 'company' && (
                  <div>
                    <Label className="text-xs uppercase font-semibold">SELECT COMPANY</Label>
                    <Select 
                      value={formData.target_company_id} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, target_company_id: value }))}
                    >
                      <SelectTrigger className="text-xs h-8">
                        <SelectValue placeholder="Select company" />
                      </SelectTrigger>
                      <SelectContent>
                        {companies.map(company => (
                          <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div>
                  <Label className="text-xs uppercase font-semibold">EXPIRES AT (OPTIONAL)</Label>
                  <Input
                    type="datetime-local"
                    value={formData.expires_at}
                    onChange={(e) => setFormData(prev => ({ ...prev, expires_at: e.target.value }))}
                    className="text-xs h-8"
                  />
                </div>
              </div>
              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => { setShowCreateDialog(false); resetForm(); }} size="sm">
                  CANCEL
                </Button>
                <Button onClick={handleSubmit} disabled={isLoading} size="sm">
                  <Send className="h-3 w-3 mr-1" />
                  {editingAnnouncement ? 'UPDATE' : 'SEND'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Announcements Table */}
      <Card>
        <CardContent className="p-2">
          <div className="overflow-auto max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">TITLE</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">TYPE</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">TARGET</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">STATUS</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">CREATED</TableHead>
                  <TableHead className="text-[10px] h-7 uppercase font-semibold">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {announcements.map((announcement) => (
                  <TableRow key={announcement.id} className="text-[11px]">
                    <TableCell className="py-1">
                      <div>
                        <div className="font-medium">{announcement.title}</div>
                        <div className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                          {announcement.message}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-1">{getTypeBadge(announcement.announcement_type)}</TableCell>
                    <TableCell className="py-1">
                      <Badge variant="outline" className="text-[10px]">
                        {announcement.company_name}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-1">
                      {announcement.is_active ? (
                        <Badge className="bg-green-500 text-[10px]">ACTIVE</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">HIDDEN</Badge>
                      )}
                    </TableCell>
                    <TableCell className="py-1 text-[10px]">
                      {new Date(announcement.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="py-1">
                      <div className="flex gap-1">
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0"
                          onClick={() => { 
                            setEditingAnnouncement(announcement);
                            setFormData({
                              title: announcement.title,
                              message: announcement.message,
                              announcement_type: announcement.announcement_type,
                              target_type: announcement.target_type,
                              target_company_id: announcement.target_company_id || '',
                              expires_at: announcement.expires_at || ''
                            });
                            setShowCreateDialog(true);
                          }}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className={`h-6 w-6 p-0 ${announcement.is_active ? 'text-yellow-600' : 'text-green-600'}`}
                          onClick={() => handleToggleActive(announcement.id, announcement.is_active)}
                        >
                          {announcement.is_active ? <AlertCircle className="h-3 w-3" /> : <Bell className="h-3 w-3" />}
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-6 w-6 p-0 text-destructive"
                          onClick={() => handleDelete(announcement.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {announcements.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      NO ANNOUNCEMENTS
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};