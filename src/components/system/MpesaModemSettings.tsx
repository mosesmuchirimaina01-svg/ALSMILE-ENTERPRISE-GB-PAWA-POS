import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Smartphone, Save, Loader2, Wifi, WifiOff, Plus, Trash2, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';

interface ModemRecord {
  id?: string;
  enable_modem: boolean;
  enable_auto_confirm: boolean;
  enable_smart_matching: boolean;
  enable_partial_payments: boolean;
  enable_overpayment_wallet: boolean;
  com_port: string;
  baud_rate: number;
  sim_phone_number: string;
  polling_interval: number;
  modem_label: string;
  modem_status: string;
  last_heartbeat: string | null;
  total_sms_processed: number;
  last_error: string | null;
}

const defaultModem: ModemRecord = {
  enable_modem: false, enable_auto_confirm: false, enable_smart_matching: true,
  enable_partial_payments: true, enable_overpayment_wallet: false,
  com_port: 'COM3', baud_rate: 9600, sim_phone_number: '', polling_interval: 3,
  modem_label: 'Primary Modem', modem_status: 'offline', last_heartbeat: null,
  total_sms_processed: 0, last_error: null,
};

export const MpesaModemSettings: React.FC = () => {
  const { toast } = useToast();
  const { selectedCompany } = useAuth();
  const [modems, setModems] = useState<ModemRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (selectedCompany?.id) fetchSettings();
  }, [selectedCompany?.id]);

  const fetchSettings = async () => {
    if (!selectedCompany?.id) return;
    setLoading(true);
    try {
      const { data } = await supabase.from('mpesa_modem_settings').select('*').eq('company_id', selectedCompany.id).order('created_at');
      if (data && data.length > 0) {
        setModems(data.map(d => ({
          id: d.id,
          enable_modem: d.enable_modem ?? false,
          enable_auto_confirm: d.enable_auto_confirm ?? false,
          enable_smart_matching: d.enable_smart_matching ?? true,
          enable_partial_payments: d.enable_partial_payments ?? true,
          enable_overpayment_wallet: d.enable_overpayment_wallet ?? false,
          com_port: d.com_port ?? 'COM3',
          baud_rate: d.baud_rate ?? 9600,
          sim_phone_number: d.sim_phone_number ?? '',
          polling_interval: d.polling_interval ?? 3,
          modem_label: d.modem_label ?? 'Primary Modem',
          modem_status: d.modem_status ?? 'offline',
          last_heartbeat: d.last_heartbeat,
          total_sms_processed: d.total_sms_processed ?? 0,
          last_error: d.last_error,
        })));
      } else {
        setModems([{ ...defaultModem }]);
      }
    } catch (error) {
      console.error('Error fetching modem settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!selectedCompany?.id) return;
    setSaving(true);
    try {
      for (const modem of modems) {
        const payload = {
          company_id: selectedCompany.id,
          enable_modem: modem.enable_modem,
          enable_auto_confirm: modem.enable_auto_confirm,
          enable_smart_matching: modem.enable_smart_matching,
          enable_partial_payments: modem.enable_partial_payments,
          enable_overpayment_wallet: modem.enable_overpayment_wallet,
          com_port: modem.com_port,
          baud_rate: modem.baud_rate,
          sim_phone_number: modem.sim_phone_number,
          polling_interval: modem.polling_interval,
          modem_label: modem.modem_label,
          updated_at: new Date().toISOString(),
        };

        if (modem.id) {
          await supabase.from('mpesa_modem_settings').update(payload).eq('id', modem.id);
        } else {
          await supabase.from('mpesa_modem_settings').insert(payload);
        }
      }
      toast({ title: '✅ SAVED', description: 'M-Pesa modem settings updated.' });
      fetchSettings();
    } catch (error: any) {
      toast({ title: 'ERROR', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const addModem = () => {
    setModems(prev => [...prev, { ...defaultModem, modem_label: `Modem ${prev.length + 1}` }]);
  };

  const removeModem = async (index: number) => {
    const modem = modems[index];
    if (modem.id) {
      await supabase.from('mpesa_modem_settings').delete().eq('id', modem.id);
    }
    setModems(prev => prev.filter((_, i) => i !== index));
    toast({ title: 'REMOVED', description: 'Modem removed.' });
  };

  const update = (index: number, key: keyof ModemRecord, value: any) => {
    setModems(prev => prev.map((m, i) => i === index ? { ...m, [key]: value } : m));
  };

  const getStatusIndicator = (modem: ModemRecord) => {
    const isOnline = modem.modem_status === 'online' && modem.last_heartbeat &&
      (Date.now() - new Date(modem.last_heartbeat).getTime()) < 60000;
    const hasError = modem.modem_status === 'error';

    if (isOnline) return <Badge className="bg-green-600 text-[9px] gap-1"><Wifi className="h-2.5 w-2.5" /> ONLINE</Badge>;
    if (hasError) return <Badge variant="destructive" className="text-[9px] gap-1"><AlertCircle className="h-2.5 w-2.5" /> ERROR</Badge>;
    return <Badge variant="secondary" className="text-[9px] gap-1"><WifiOff className="h-2.5 w-2.5" /> OFFLINE</Badge>;
  };

  if (loading) return <div className="flex items-center justify-center h-32 text-xs uppercase">LOADING SETTINGS...</div>;

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-green-600" />
          M-PESA MODEM INTEGRATION
        </h3>
        <Button size="sm" variant="outline" onClick={addModem} className="h-7 text-xs uppercase">
          <Plus className="h-3 w-3 mr-1" /> ADD MODEM
        </Button>
      </div>

      {modems.map((modem, idx) => (
        <Card key={idx}>
          <CardHeader className="p-3 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Input value={modem.modem_label} onChange={(e) => update(idx, 'modem_label', e.target.value)}
                className="h-6 text-xs font-bold uppercase w-40 border-dashed" />
              {getStatusIndicator(modem)}
              {modem.last_heartbeat && modem.modem_status === 'online' && (
                <span className="text-[9px] text-muted-foreground">
                  Last seen {formatDistanceToNow(new Date(modem.last_heartbeat))} ago
                </span>
              )}
              {modem.total_sms_processed > 0 && (
                <Badge variant="outline" className="text-[9px]">{modem.total_sms_processed} SMS</Badge>
              )}
            </div>
            {modems.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => removeModem(idx)} className="h-6 text-[9px] text-destructive">
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-3 space-y-3">
            {modem.last_error && (
              <div className="text-[10px] text-destructive bg-destructive/10 p-2 rounded flex items-center gap-1">
                <AlertCircle className="h-3 w-3" /> {modem.last_error}
              </div>
            )}
            {/* Toggles */}
            <div className="space-y-2">
              {[
                { key: 'enable_modem' as const, label: 'Enable Modem', desc: 'Activate GSM modem SMS listener' },
                { key: 'enable_auto_confirm' as const, label: 'Auto Confirm', desc: 'Auto-confirm matched payments' },
                { key: 'enable_smart_matching' as const, label: 'Smart Matching', desc: 'Match by phone, amount, time' },
                { key: 'enable_partial_payments' as const, label: 'Partial Payments', desc: 'Allow partial invoice payments' },
                { key: 'enable_overpayment_wallet' as const, label: 'Overpayment Wallet', desc: 'Store overpayment as credit' },
              ].map(toggle => (
                <div key={toggle.key} className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase">{toggle.label}</p>
                    <p className="text-[9px] text-muted-foreground">{toggle.desc}</p>
                  </div>
                  <Switch checked={modem[toggle.key] as boolean} onCheckedChange={(v) => update(idx, toggle.key, v)} />
                </div>
              ))}
            </div>
            {/* Config */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[9px] uppercase font-semibold">COM PORT</Label>
                <Select value={modem.com_port} onValueChange={(v) => update(idx, 'com_port', v)}>
                  <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['COM1','COM2','COM3','COM4','COM5','COM6','COM7','COM8','/dev/ttyUSB0','/dev/ttyUSB1'].map(p => (
                      <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[9px] uppercase font-semibold">BAUD RATE</Label>
                <Select value={String(modem.baud_rate)} onValueChange={(v) => update(idx, 'baud_rate', parseInt(v))}>
                  <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[9600,19200,38400,57600,115200].map(r => (
                      <SelectItem key={r} value={String(r)} className="text-xs">{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[9px] uppercase font-semibold">SIM PHONE NUMBER</Label>
                <Input value={modem.sim_phone_number} onChange={(e) => update(idx, 'sim_phone_number', e.target.value)} placeholder="0712345678" className="h-7 text-xs" />
              </div>
              <div>
                <Label className="text-[9px] uppercase font-semibold">POLLING INTERVAL (sec)</Label>
                <Input type="number" value={modem.polling_interval} onChange={(e) => update(idx, 'polling_interval', parseInt(e.target.value) || 3)} min={1} max={30} className="h-7 text-xs" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      <Button onClick={handleSave} disabled={saving} className="w-full uppercase text-xs">
        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
        SAVE ALL SETTINGS
      </Button>
    </div>
  );
};

export default MpesaModemSettings;
