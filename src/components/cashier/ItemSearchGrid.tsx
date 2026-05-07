import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Delete } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface Product {
  id: string;
  code: string;
  name: string;
  price: number;
  wholesale_price?: number | null;
  stock_quantity: number;
  image_url?: string | null;
}

interface ItemSearchGridProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectProduct: (product: Product) => void;
  pricingMode?: 'retail' | 'wholesale';
}

export const ItemSearchGrid: React.FC<ItemSearchGridProps> = ({
  open,
  onOpenChange,
  onSelectProduct,
  pricingMode = 'retail',
}) => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchCode, setSearchCode] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const displayPrice = (p: Product) => {
    if (pricingMode === 'wholesale' && p.wholesale_price && Number(p.wholesale_price) > 0) {
      return Number(p.wholesale_price);
    }
    return Number(p.price);
  };

  useEffect(() => {
    if (open && profile?.company_id) {
      fetchProducts();
      setSearchCode('');
    }
  }, [open, profile]);

  useEffect(() => {
    if (searchCode) {
      const filtered = products.filter(p => 
        p.code.toLowerCase().includes(searchCode.toLowerCase()) ||
        p.name.toLowerCase().includes(searchCode.toLowerCase())
      );
      setFilteredProducts(filtered);
    } else {
      setFilteredProducts(products);
    }
  }, [searchCode, products]);

  const fetchProducts = async () => {
    if (!profile?.company_id) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, code, name, price, wholesale_price, stock_quantity, image_url')
        .eq('company_id', profile.company_id)
        .eq('is_active', true)
        .eq('blocked_from_selling', false)
        .order('name')
        .limit(500);

      if (error) throw error;
      setProducts(data || []);
      setFilteredProducts(data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleKeypadPress = (key: string) => {
    if (key === 'clear') {
      setSearchCode('');
    } else if (key === 'backspace') {
      setSearchCode(prev => prev.slice(0, -1));
    } else if (key === 'enter') {
      // Select first matching product
      if (filteredProducts.length === 1) {
        handleSelectProduct(filteredProducts[0]);
      }
    } else {
      setSearchCode(prev => prev + key);
    }
  };

  const handleSelectProduct = (product: Product) => {
    if (Number(product.stock_quantity) <= 0) {
      toast({
        title: 'OUT OF STOCK',
        description: `${product.name} is out of stock and cannot be sold.`,
        variant: 'destructive',
      });
      return;
    }
    onSelectProduct(product);
    setSearchCode('');
    onOpenChange(false);
  };

  // Display 7 rows of products (70 items max in a 7x10 grid)
  const displayProducts = filteredProducts.slice(0, 70);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="uppercase flex items-center gap-2">
            <Search className="h-5 w-5" />
            ITEM SEARCH
          </DialogTitle>
        </DialogHeader>

        <div className="flex gap-4 h-[70vh]">
          {/* Product Grid - 7 rows x 10 columns */}
          <div className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              {loading ? (
                <div className="flex items-center justify-center h-full text-sm">
                  Loading products...
                </div>
              ) : displayProducts.length === 0 ? (
                <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                  No products found
                </div>
              ) : (
                <div className="item-grid">
                  {displayProducts.map((product) => {
                    const outOfStock = Number(product.stock_quantity) <= 0;
                    const shownPrice = displayPrice(product);
                    return (
                      <button
                        key={product.id}
                        onClick={() => handleSelectProduct(product)}
                        disabled={outOfStock}
                        title={outOfStock ? 'OUT OF STOCK' : product.name}
                        className={`item-grid-cell ${outOfStock ? 'bg-muted opacity-50 cursor-not-allowed' : 'bg-card hover:bg-accent'}`}
                      >
                        {product.image_url ? (
                          <img src={product.image_url} alt={product.name} className="w-8 h-8 object-cover rounded" />
                        ) : (
                          <div className="w-8 h-8 bg-muted rounded flex items-center justify-center text-xs font-bold">
                            {product.name.substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="text-[0.5rem] font-semibold truncate w-full mt-1">
                          {product.name.substring(0, 12)}
                        </div>
                        <div className="text-[0.45rem] text-muted-foreground">
                          {product.code}
                        </div>
                        <div className={`text-[0.5rem] font-bold ${pricingMode === 'wholesale' && product.wholesale_price && Number(product.wholesale_price) > 0 ? 'text-amber-600' : 'text-primary'}`}>
                          {shownPrice.toFixed(0)}
                          {pricingMode === 'wholesale' && product.wholesale_price && Number(product.wholesale_price) > 0 ? ' WS' : ''}
                        </div>
                        {outOfStock && (
                          <div className="text-[0.45rem] font-bold text-red-600 uppercase">OUT</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Dealer Keypad */}
          <div className="w-64 space-y-4">
            {/* Code Display */}
            <div className="space-y-2">
              <label className="text-xs uppercase font-semibold">ITEM CODE</label>
              <Input
                ref={inputRef}
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder="Enter code..."
                className="text-lg font-mono text-center h-12"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleKeypadPress('enter');
                  }
                }}
              />
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 dealer-keypad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                <Button
                  key={num}
                  variant="outline"
                  onClick={() => handleKeypadPress(num)}
                  className="h-14 text-xl font-bold"
                >
                  {num}
                </Button>
              ))}
              <Button
                variant="outline"
                onClick={() => handleKeypadPress('clear')}
                className="h-14 text-sm font-bold text-red-600"
              >
                CLR
              </Button>
              <Button
                variant="outline"
                onClick={() => handleKeypadPress('0')}
                className="h-14 text-xl font-bold"
              >
                0
              </Button>
              <Button
                variant="outline"
                onClick={() => handleKeypadPress('backspace')}
                className="h-14"
              >
                <Delete className="h-5 w-5" />
              </Button>
            </div>

            {/* Enter Button */}
            <Button
              onClick={() => handleKeypadPress('enter')}
              disabled={filteredProducts.length === 0}
              className="w-full h-14 text-lg font-bold uppercase bg-green-600 hover:bg-green-700"
            >
              ENTER
            </Button>

            {/* Match Count */}
            <div className="text-center text-xs text-muted-foreground">
              {filteredProducts.length} items found
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
