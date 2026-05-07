import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Clock, Play, Square, User, Calendar } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

interface Shift {
  id: string;
  cashier_id: string;
  opening_cash: number;
  closing_cash: number | null;
  opened_at: string;
  closed_at: string | null;
  status: 'open' | 'closed';
  cashier?: { full_name: string };
}

interface ShiftTabProps {
  showAllShifts?: boolean; // For backoffice view
}

export const ShiftTab: React.FC<ShiftTabProps> = ({ showAllShifts = false }) => {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState<string>(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (profile?.company_id) {
      fetchShifts();
    }
  }, [profile, dateFilter, showAllShifts]);

  const fetchShifts = async () => {
    if (!profile?.company_id) return;

    setLoading(true);
    try {
      let query = supabase
        .from('shifts')
        .select(`
          *,
          cashier:profiles!shifts_cashier_id_fkey(full_name)
        `)
        .eq('company_id', profile.company_id)
        .gte('opened_at', `${dateFilter}T00:00:00`)
        .lte('opened_at', `${dateFilter}T23:59:59`)
        .order('opened_at', { ascending: false });

      // If not showing all shifts, filter to current cashier only
      if (!showAllShifts) {
        query = query.eq('cashier_id', profile.id);
      }

      const { data, error } = await query;

      if (error) throw error;
      setShifts(data || []);
    } catch (error) {
      console.error('Error fetching shifts:', error);
      toast({
        title: "ERROR",
        description: "Failed to fetch shifts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateShiftDuration = (openedAt: string, closedAt: string | null) => {
    const start = new Date(openedAt);
    const end = closedAt ? new Date(closedAt) : new Date();
    const diffMs = end.getTime() - start.getTime();
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  const openShifts = shifts.filter(s => s.status === 'open');
  const closedShifts = shifts.filter(s => s.status === 'closed');

  return (
    <div className="space-y-4">
      {/* Header with date filter */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold uppercase">SHIFT MANAGEMENT</h2>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-8 px-2 border rounded text-xs"
          />
          <Button size="sm" onClick={fetchShifts} className="h-8 text-xs uppercase">
            REFRESH
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">TOTAL SHIFTS</div>
            <div className="text-xl font-bold">{shifts.length}</div>
          </CardContent>
        </Card>
        <Card className="border-green-500">
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">OPEN</div>
            <div className="text-xl font-bold text-green-600">{openShifts.length}</div>
          </CardContent>
        </Card>
        <Card className="border-gray-500">
          <CardContent className="p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase">CLOSED</div>
            <div className="text-xl font-bold text-gray-600">{closedShifts.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Shifts Table */}
      <Card>
        <CardHeader className="py-2 px-3">
          <CardTitle className="text-sm uppercase">SHIFT RECORDS</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 text-center text-xs">Loading shifts...</div>
          ) : shifts.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No shifts found for selected date
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="uppercase">CASHIER</TableHead>
                  <TableHead className="uppercase">STATUS</TableHead>
                  <TableHead className="uppercase">START TIME</TableHead>
                  <TableHead className="uppercase">END TIME</TableHead>
                  <TableHead className="uppercase">DURATION</TableHead>
                  <TableHead className="uppercase text-right">OPENING</TableHead>
                  <TableHead className="uppercase text-right">CLOSING</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shifts.map((shift) => (
                  <TableRow key={shift.id} className="text-xs">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {shift.cashier?.full_name || 'Unknown'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={shift.status === 'open' ? 'default' : 'secondary'}
                        className={`text-xs ${shift.status === 'open' ? 'bg-green-600' : ''}`}
                      >
                        {shift.status === 'open' ? (
                          <><Play className="h-2 w-2 mr-1" /> OPEN</>
                        ) : (
                          <><Square className="h-2 w-2 mr-1" /> CLOSED</>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(shift.opened_at), 'HH:mm:ss')}
                    </TableCell>
                    <TableCell>
                      {shift.closed_at ? format(new Date(shift.closed_at), 'HH:mm:ss') : '-'}
                    </TableCell>
                    <TableCell>
                      <Clock className="h-3 w-3 inline mr-1" />
                      {calculateShiftDuration(shift.opened_at, shift.closed_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      KES {Number(shift.opening_cash).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      {shift.closing_cash !== null ? `KES ${Number(shift.closing_cash).toFixed(2)}` : '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
