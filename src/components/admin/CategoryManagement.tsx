import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, FolderTree, Edit, Trash2, Search } from 'lucide-react';

interface Category {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  product_count?: number;
}

export const CategoryManagement: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '' });

  useEffect(() => {
    if (selectedCompany?.id) {
      fetchCategories();
    }
  }, [selectedCompany]);

  const fetchCategories = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);

    try {
      // Get categories
      const { data: categoriesData, error: catError } = await supabase
        .from('categories')
        .select('*')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true)
        .order('name');

      if (catError) throw catError;

      // Get product counts per category
      const { data: productsData } = await supabase
        .from('products')
        .select('category_id')
        .eq('company_id', selectedCompany.id)
        .eq('is_active', true);

      const productCounts: Record<string, number> = {};
      (productsData || []).forEach(p => {
        if (p.category_id) {
          productCounts[p.category_id] = (productCounts[p.category_id] || 0) + 1;
        }
      });

      const categoriesWithCounts = (categoriesData || []).map(cat => ({
        ...cat,
        product_count: productCounts[cat.id] || 0
      }));

      setCategories(categoriesWithCounts);
    } catch (error) {
      console.error('Error fetching categories:', error);
      toast({ title: 'ERROR', description: 'Failed to fetch categories', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast({ title: 'ERROR', description: 'Category name is required', variant: 'destructive' });
      return;
    }

    try {
      if (editingCategory) {
        const { error } = await supabase
          .from('categories')
          .update({
            name: formData.name.trim(),
            description: formData.description.trim() || null
          })
          .eq('id', editingCategory.id);

        if (error) throw error;
        toast({ title: 'SUCCESS', description: 'Category updated' });
      } else {
        const { error } = await supabase
          .from('categories')
          .insert({
            name: formData.name.trim(),
            description: formData.description.trim() || null,
            company_id: selectedCompany?.id,
            is_active: true
          });

        if (error) throw error;
        toast({ title: 'SUCCESS', description: 'Category created' });
      }

      setShowDialog(false);
      setEditingCategory(null);
      setFormData({ name: '', description: '' });
      fetchCategories();
    } catch (error: any) {
      console.error('Error saving category:', error);
      toast({ title: 'ERROR', description: error.message || 'Failed to save', variant: 'destructive' });
    }
  };

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setFormData({ name: category.name, description: category.description || '' });
    setShowDialog(true);
  };

  const handleDelete = async (category: Category) => {
    if (category.product_count && category.product_count > 0) {
      toast({ title: 'CANNOT DELETE', description: 'Category has products assigned', variant: 'destructive' });
      return;
    }

    if (!confirm(`Delete category "${category.name}"?`)) return;

    try {
      const { error } = await supabase
        .from('categories')
        .update({ is_active: false })
        .eq('id', category.id);

      if (error) throw error;
      toast({ title: 'DELETED', description: 'Category removed' });
      fetchCategories();
    } catch (error) {
      toast({ title: 'ERROR', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold uppercase flex items-center gap-2">
          <FolderTree className="h-4 w-4" />
          PRODUCT CATEGORIES
        </h3>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-7 h-7 w-40 text-xs"
            />
          </div>
          <Button
            size="sm"
            onClick={() => { setEditingCategory(null); setFormData({ name: '', description: '' }); setShowDialog(true); }}
            className="h-7 text-xs uppercase"
          >
            <Plus className="h-3 w-3 mr-1" /> ADD CATEGORY
          </Button>
        </div>
      </div>

      {/* Categories Table */}
      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardContent className="flex-1 overflow-hidden p-0">
          {loading ? (
            <div className="flex items-center justify-center h-32 text-xs uppercase">LOADING...</div>
          ) : filteredCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
              <FolderTree className="h-8 w-8 mb-2" />
              <span className="text-xs uppercase">NO CATEGORIES FOUND</span>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-[10px] uppercase">NAME</TableHead>
                    <TableHead className="text-[10px] uppercase">DESCRIPTION</TableHead>
                    <TableHead className="text-[10px] text-center uppercase">PRODUCTS</TableHead>
                    <TableHead className="text-[10px] w-24 uppercase">ACTIONS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCategories.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell className="text-xs font-medium">{category.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {category.description || '-'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className="text-[9px]">
                          {category.product_count || 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEdit(category)}
                            className="h-6 w-6 p-0"
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(category)}
                            className="h-6 w-6 p-0 text-destructive"
                            disabled={(category.product_count || 0) > 0}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">
              {editingCategory ? 'EDIT CATEGORY' : 'ADD CATEGORY'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-[10px] uppercase">NAME *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Category name"
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] uppercase">DESCRIPTION</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description"
                className="text-xs resize-none"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowDialog(false)} className="text-xs uppercase">
              CANCEL
            </Button>
            <Button size="sm" onClick={handleSubmit} className="text-xs uppercase">
              {editingCategory ? 'UPDATE' : 'CREATE'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CategoryManagement;
