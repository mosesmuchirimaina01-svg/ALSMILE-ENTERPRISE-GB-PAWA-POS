import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Gift, Search, UserPlus, Star } from 'lucide-react';
import { useLoyalty, LoyaltyMember } from '@/hooks/useLoyalty';

interface LoyaltyPromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: (member: LoyaltyMember | null) => void;
  totalAmount: number;
}

export const LoyaltyPromptDialog: React.FC<LoyaltyPromptDialogProps> = ({
  open,
  onOpenChange,
  onContinue,
  totalAmount,
}) => {
  const { findMemberByLoyaltyNumber, findMemberByPhone, addMember, settings } = useLoyalty();
  const [searchValue, setSearchValue] = useState('');
  const [foundMember, setFoundMember] = useState<LoyaltyMember | null>(null);
  const [searching, setSearching] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [adding, setAdding] = useState(false);

  const handleSearch = async () => {
    if (!searchValue.trim()) return;
    setSearching(true);
    let member = await findMemberByLoyaltyNumber(searchValue.trim());
    if (!member) member = await findMemberByPhone(searchValue.trim());
    setFoundMember(member);
    setSearching(false);
    if (!member) {
      setShowAddMember(true);
      setNewPhone(searchValue.trim());
    }
  };

  const handleAddMember = async () => {
    if (!newName.trim() || !newPhone.trim()) return;
    setAdding(true);
    const member = await addMember(newName.trim(), newPhone.trim());
    if (member) {
      setFoundMember(member);
      setShowAddMember(false);
    }
    setAdding(false);
  };

  const handleContinue = () => {
    onContinue(foundMember);
    resetState();
  };

  const handleSkip = () => {
    onContinue(null);
    resetState();
  };

  const resetState = () => {
    setSearchValue('');
    setFoundMember(null);
    setShowAddMember(false);
    setNewName('');
    setNewPhone('');
  };

  const potentialPoints = Math.floor(totalAmount * settings.points_per_ksh);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetState(); onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="uppercase text-xs flex items-center gap-2">
            <Gift className="h-4 w-4 text-primary" />
            LOYALTY PROGRAMME
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="text-center p-2 bg-primary/10 rounded">
            <p className="text-xs text-muted-foreground">THIS SALE EARNS</p>
            <p className="text-lg font-bold text-primary flex items-center justify-center gap-1">
              <Star className="h-4 w-4" /> {potentialPoints} POINTS
            </p>
          </div>

          {!foundMember && !showAddMember && (
            <>
              <div>
                <Label className="text-xs uppercase">LOYALTY NUMBER / PHONE</Label>
                <div className="flex gap-2">
                  <Input
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="Enter loyalty number or phone..."
                    className="h-8 text-xs"
                    autoFocus
                  />
                  <Button size="sm" onClick={handleSearch} disabled={searching} className="h-8 text-xs">
                    <Search className="h-3 w-3 mr-1" />
                    {searching ? '...' : 'FIND'}
                  </Button>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddMember(true)}
                className="w-full h-8 text-xs uppercase"
              >
                <UserPlus className="h-3 w-3 mr-1" /> NEW MEMBER
              </Button>
            </>
          )}

          {foundMember && (
            <div className="p-3 border rounded-lg bg-green-50 dark:bg-green-900/20 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm">{foundMember.customer_name}</span>
                <Badge variant="outline" className="text-xs">{foundMember.tier.toUpperCase()}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-muted-foreground">Loyalty #:</span>
                  <span className="ml-1 font-mono">{foundMember.loyalty_number}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Phone:</span>
                  <span className="ml-1">{foundMember.phone_number}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Balance:</span>
                  <span className="ml-1 font-bold text-primary">{foundMember.points_balance} pts</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Value:</span>
                  <span className="ml-1">KES {(foundMember.points_balance / settings.redemption_rate).toFixed(0)}</span>
                </div>
              </div>
            </div>
          )}

          {showAddMember && !foundMember && (
            <div className="p-3 border rounded-lg space-y-2">
              <p className="text-xs font-bold uppercase">REGISTER NEW MEMBER</p>
              <div>
                <Label className="text-xs">FULL NAME</Label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} className="h-8 text-xs" placeholder="Customer name" />
              </div>
              <div>
                <Label className="text-xs">PHONE NUMBER</Label>
                <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className="h-8 text-xs" placeholder="0712345678" />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleAddMember} disabled={adding} className="h-7 text-xs flex-1">
                  {adding ? 'ADDING...' : 'ADD MEMBER'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowAddMember(false)} className="h-7 text-xs">
                  CANCEL
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleSkip} className="text-xs uppercase flex-1">
            SKIP
          </Button>
          <Button size="sm" onClick={handleContinue} className="text-xs uppercase flex-1">
            {foundMember ? 'CONTINUE WITH MEMBER' : 'CONTINUE WITHOUT'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
