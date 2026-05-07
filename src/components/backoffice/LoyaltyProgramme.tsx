import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Gift, Users, Star, Settings, Search, Plus, ArrowUpDown, TrendingUp, BarChart3, Crown } from "lucide-react";
import { useLoyalty, LoyaltyMember } from "@/hooks/useLoyalty";
import { format } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export const LoyaltyProgramme: React.FC = () => {
  const {
    settings, members, loading, saveSettings, addMember,
    fetchMembers, fetchTransactions, getPointsValue,
  } = useLoyalty();

  const [activeTab, setActiveTab] = useState("overview");
  const [localSettings, setLocalSettings] = useState(settings);
  const [customerSearch, setCustomerSearch] = useState("");
  const [showAddMember, setShowAddMember] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [adding, setAdding] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [selectedMember, setSelectedMember] = useState<LoyaltyMember | null>(null);
  const [memberTransactions, setMemberTransactions] = useState<any[]>([]);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (activeTab === 'rewards') {
      loadTransactions();
    }
  }, [activeTab]);

  const loadTransactions = async (memberId?: string) => {
    const txns = await fetchTransactions(memberId);
    setTransactions(txns);
  };

  const handleSaveSettings = async () => {
    await saveSettings(localSettings);
  };

  const handleAddMember = async () => {
    if (!newName.trim() || !newPhone.trim()) return;
    setAdding(true);
    await addMember(newName.trim(), newPhone.trim());
    setNewName("");
    setNewPhone("");
    setShowAddMember(false);
    setAdding(false);
  };

  const viewMemberProfile = async (member: LoyaltyMember) => {
    setSelectedMember(member);
    const txns = await fetchTransactions(member.id);
    setMemberTransactions(txns);
  };

  const filteredMembers = members.filter(m =>
    m.customer_name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    m.phone_number.includes(customerSearch) ||
    m.loyalty_number.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const totalPointsIssued = members.reduce((s, m) => s + m.total_points_earned, 0);
  const totalPointsRedeemed = members.reduce((s, m) => s + m.total_points_redeemed, 0);
  const activePoints = members.reduce((s, m) => s + m.points_balance, 0);

  // Analytics data
  const topCustomers = [...members].sort((a, b) => b.total_points_earned - a.total_points_earned).slice(0, 10);
  const tierData = ['bronze', 'silver', 'gold', 'platinum'].map(tier => ({
    name: tier.charAt(0).toUpperCase() + tier.slice(1),
    count: members.filter(m => m.tier === tier).length,
  })).filter(t => t.count > 0);
  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', '#f59e0b', '#8b5cf6'];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Gift className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-bold uppercase">Loyalty Programme</h2>
        <Badge variant={settings.enabled ? "default" : "secondary"} className="ml-2">
          {settings.enabled ? "ACTIVE" : "INACTIVE"}
        </Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="rewards">Transactions</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <Users className="h-8 w-8 mx-auto text-primary mb-2" />
                <p className="text-2xl font-bold">{members.length}</p>
                <p className="text-xs text-muted-foreground">Total Members</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Star className="h-8 w-8 mx-auto text-yellow-500 mb-2" />
                <p className="text-2xl font-bold">{totalPointsIssued.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Points Issued</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Gift className="h-8 w-8 mx-auto text-green-600 mb-2" />
                <p className="text-2xl font-bold">{totalPointsRedeemed.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Points Redeemed</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <TrendingUp className="h-8 w-8 mx-auto text-orange-500 mb-2" />
                <p className="text-2xl font-bold">KES {getPointsValue(activePoints).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Active Points Value</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Programme Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="p-2 border rounded">
                  <p className="text-xs text-muted-foreground">Earn Rate</p>
                  <p className="font-bold">KSH {settings.points_per_ksh} = 1 pt</p>
                </div>
                <div className="p-2 border rounded">
                  <p className="text-xs text-muted-foreground">Redemption</p>
                  <p className="font-bold">{settings.redemption_rate} pts = KES 1</p>
                </div>
                <div className="p-2 border rounded">
                  <p className="text-xs text-muted-foreground">Min Redeem</p>
                  <p className="font-bold">{settings.min_redemption} pts</p>
                </div>
                <div className="p-2 border rounded">
                  <p className="text-xs text-muted-foreground">Min Purchase</p>
                  <p className="font-bold">KES {settings.min_purchase_for_points}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Top Loyal Customers */}
          {topCustomers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><Crown className="h-4 w-4" /> Top Loyal Customers</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">#</TableHead>
                      <TableHead className="text-xs">Customer</TableHead>
                      <TableHead className="text-xs">Tier</TableHead>
                      <TableHead className="text-xs text-right">Lifetime Points</TableHead>
                      <TableHead className="text-xs text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topCustomers.slice(0, 5).map((m, i) => (
                      <TableRow key={m.id}>
                        <TableCell className="text-sm font-bold">{i + 1}</TableCell>
                        <TableCell className="text-sm">{m.customer_name}</TableCell>
                        <TableCell><Badge variant="outline" className="text-[10px]">{m.tier.toUpperCase()}</Badge></TableCell>
                        <TableCell className="text-sm text-right">{m.total_points_earned.toLocaleString()}</TableCell>
                        <TableCell className="text-sm text-right font-bold">{m.points_balance.toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Members Tab */}
        <TabsContent value="members" className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, or loyalty #..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="pl-8 h-9 text-sm"
              />
            </div>
            <Button size="sm" onClick={() => setShowAddMember(true)}>
              <Plus className="h-3 w-3 mr-1" /> Add Member
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Name</TableHead>
                    <TableHead className="text-xs">Phone</TableHead>
                    <TableHead className="text-xs">Loyalty #</TableHead>
                    <TableHead className="text-xs text-right">Balance</TableHead>
                    <TableHead className="text-xs text-right">Earned</TableHead>
                    <TableHead className="text-xs text-right">Redeemed</TableHead>
                    <TableHead className="text-xs">Tier</TableHead>
                    <TableHead className="text-xs">Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMembers.map((member) => (
                    <TableRow key={member.id} className="cursor-pointer hover:bg-accent/50" onClick={() => viewMemberProfile(member)}>
                      <TableCell className="text-sm font-medium">{member.customer_name}</TableCell>
                      <TableCell className="text-sm">{member.phone_number}</TableCell>
                      <TableCell className="text-sm font-mono">{member.loyalty_number}</TableCell>
                      <TableCell className="text-sm text-right font-bold">{member.points_balance.toLocaleString()}</TableCell>
                      <TableCell className="text-sm text-right text-green-600">{member.total_points_earned.toLocaleString()}</TableCell>
                      <TableCell className="text-sm text-right text-red-600">{member.total_points_redeemed.toLocaleString()}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{member.tier.toUpperCase()}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{format(new Date(member.created_at), 'dd/MM/yyyy')}</TableCell>
                    </TableRow>
                  ))}
                  {filteredMembers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-sm text-muted-foreground py-8">
                        {loading ? "Loading..." : "No members found. Click 'Add Member' to enroll customers."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Transactions Tab */}
        <TabsContent value="rewards" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase flex items-center gap-2">
              <ArrowUpDown className="h-4 w-4" /> All Transactions
            </h3>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Date</TableHead>
                    <TableHead className="text-xs">Type</TableHead>
                    <TableHead className="text-xs text-right">Points</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((txn: any) => (
                    <TableRow key={txn.id}>
                      <TableCell className="text-xs">{format(new Date(txn.created_at), 'dd/MM/yyyy HH:mm')}</TableCell>
                      <TableCell>
                        <Badge variant={txn.transaction_type === 'earn' || txn.transaction_type === 'welcome_bonus' ? 'default' : 'destructive'} className="text-xs">
                          {txn.transaction_type.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-xs text-right font-bold ${txn.points > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {txn.points > 0 ? '+' : ''}{txn.points}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{txn.description}</TableCell>
                    </TableRow>
                  ))}
                  {transactions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                        No transactions yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Top Customers by Points</CardTitle>
              </CardHeader>
              <CardContent>
                {topCustomers.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={topCustomers.slice(0, 8)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis type="category" dataKey="customer_name" width={100} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="total_points_earned" fill="hsl(var(--primary))" name="Points Earned" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><Crown className="h-4 w-4" /> Members by Tier</CardTitle>
              </CardHeader>
              <CardContent>
                {tierData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={tierData} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, count }) => `${name}: ${count}`}>
                        {tierData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Loyalty Programme Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="text-center p-3 border rounded">
                  <p className="text-2xl font-bold">{members.length}</p>
                  <p className="text-xs text-muted-foreground">Total Members</p>
                </div>
                <div className="text-center p-3 border rounded">
                  <p className="text-2xl font-bold text-green-600">{totalPointsIssued.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Points Issued</p>
                </div>
                <div className="text-center p-3 border rounded">
                  <p className="text-2xl font-bold text-red-600">{totalPointsRedeemed.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Points Redeemed</p>
                </div>
                <div className="text-center p-3 border rounded">
                  <p className="text-2xl font-bold text-primary">{activePoints.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Active Points</p>
                </div>
                <div className="text-center p-3 border rounded">
                  <p className="text-2xl font-bold">KES {getPointsValue(activePoints).toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Liability Value</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Settings className="h-4 w-4" /> Programme Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <Label className="font-medium">Enable Loyalty Programme</Label>
                  <p className="text-xs text-muted-foreground">Activate points earning for customers</p>
                </div>
                <Switch
                  checked={localSettings.enabled}
                  onCheckedChange={(v) => setLocalSettings({ ...localSettings, enabled: v })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs">KSH spent per 1 point earned</Label>
                  <Input type="number" value={localSettings.points_per_ksh} onChange={(e) => setLocalSettings({ ...localSettings, points_per_ksh: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Points needed for KSH 1 redemption</Label>
                  <Input type="number" value={localSettings.redemption_rate} onChange={(e) => setLocalSettings({ ...localSettings, redemption_rate: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Minimum points to redeem</Label>
                  <Input type="number" value={localSettings.min_redemption} onChange={(e) => setLocalSettings({ ...localSettings, min_redemption: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Max redemption per transaction (0 = unlimited)</Label>
                  <Input type="number" value={localSettings.max_redemption_per_transaction} onChange={(e) => setLocalSettings({ ...localSettings, max_redemption_per_transaction: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Welcome bonus points</Label>
                  <Input type="number" value={localSettings.welcome_bonus} onChange={(e) => setLocalSettings({ ...localSettings, welcome_bonus: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Minimum purchase for points (KES)</Label>
                  <Input type="number" value={localSettings.min_purchase_for_points} onChange={(e) => setLocalSettings({ ...localSettings, min_purchase_for_points: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Points expiry (days, 0 = never)</Label>
                  <Input type="number" value={localSettings.points_expiry_days} onChange={(e) => setLocalSettings({ ...localSettings, points_expiry_days: Number(e.target.value) })} className="h-9 text-sm" />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <Label className="font-medium">Allow Partial Redemption</Label>
                  <p className="text-xs text-muted-foreground">Let customers redeem part of their points</p>
                </div>
                <Switch
                  checked={localSettings.allow_partial_redemption}
                  onCheckedChange={(v) => setLocalSettings({ ...localSettings, allow_partial_redemption: v })}
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button size="sm" onClick={handleSaveSettings}>Save Settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Member Dialog */}
      <Dialog open={showAddMember} onOpenChange={setShowAddMember}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">Add Loyalty Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Full Name</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Customer name" className="h-9 text-sm" />
            </div>
            <div>
              <Label className="text-xs">Phone Number</Label>
              <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="0712345678" className="h-9 text-sm" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowAddMember(false)}>Cancel</Button>
            <Button size="sm" onClick={handleAddMember} disabled={adding || !newName.trim() || !newPhone.trim()}>
              {adding ? 'Adding...' : 'Add Member'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Member Profile Dialog */}
      <Dialog open={!!selectedMember} onOpenChange={(open) => { if (!open) setSelectedMember(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm uppercase">Customer Loyalty Profile</DialogTitle>
          </DialogHeader>
          {selectedMember && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-primary/5 rounded-lg">
                <div>
                  <p className="font-bold">{selectedMember.customer_name}</p>
                  <p className="text-xs text-muted-foreground">{selectedMember.phone_number} • {selectedMember.loyalty_number}</p>
                </div>
                <Badge variant="outline">{selectedMember.tier.toUpperCase()}</Badge>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-2 border rounded">
                  <p className="text-lg font-bold text-primary">{selectedMember.points_balance.toLocaleString()}</p>
                  <p className="text-[10px] text-muted-foreground">Balance</p>
                </div>
                <div className="text-center p-2 border rounded">
                  <p className="text-lg font-bold text-green-600">{selectedMember.total_points_earned.toLocaleString()}</p>
                  <p className="text-[10px] text-muted-foreground">Lifetime Earned</p>
                </div>
                <div className="text-center p-2 border rounded">
                  <p className="text-lg font-bold text-red-600">{selectedMember.total_points_redeemed.toLocaleString()}</p>
                  <p className="text-[10px] text-muted-foreground">Lifetime Redeemed</p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase mb-2">Recent Activity</h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-[10px]">Date</TableHead>
                      <TableHead className="text-[10px]">Type</TableHead>
                      <TableHead className="text-[10px] text-right">Points</TableHead>
                      <TableHead className="text-[10px]">Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {memberTransactions.map((txn: any) => (
                      <TableRow key={txn.id}>
                        <TableCell className="text-[11px]">{format(new Date(txn.created_at), 'dd/MM HH:mm')}</TableCell>
                        <TableCell>
                          <Badge variant={txn.points > 0 ? 'default' : 'destructive'} className="text-[10px]">
                            {txn.transaction_type.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className={`text-[11px] text-right font-bold ${txn.points > 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {txn.points > 0 ? '+' : ''}{txn.points}
                        </TableCell>
                        <TableCell className="text-[11px] text-muted-foreground">{txn.description}</TableCell>
                      </TableRow>
                    ))}
                    {memberTransactions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-xs text-muted-foreground py-4">No activity</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LoyaltyProgramme;
