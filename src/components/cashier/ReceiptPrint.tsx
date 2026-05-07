import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Printer, X } from 'lucide-react';
import { generatePrintDocument, printDocument } from '@/components/shared/PrintableHeader';
import { useAuth } from '@/contexts/AuthContext';
import QRCode from 'qrcode';

interface ReceiptItem {
  itemName: string;
  qty: number;
  price: number;
}

interface ReceiptPrintProps {
  open: boolean;
  onClose: () => void;
  items: ReceiptItem[];
  totalAmount: number;
  amountReceived: number;
  paymentMethod: string;
  cashierName: string;
  companyName: string;
  receiptNumber: string;
  autoPrint?: boolean;
}

export const ReceiptPrint: React.FC<ReceiptPrintProps> = ({
  open,
  onClose,
  items,
  totalAmount,
  amountReceived,
  paymentMethod,
  cashierName,
  companyName,
  receiptNumber,
  autoPrint = true,
}) => {
  const { selectedCompany } = useAuth();
  const hasPrinted = useRef(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Generate QR encoding compact receipt summary
  useEffect(() => {
    if (!open) return;
    const payload = JSON.stringify({
      r: receiptNumber,
      c: selectedCompany?.name || companyName,
      t: Number(totalAmount.toFixed(2)),
      p: paymentMethod,
      d: new Date().toISOString(),
      n: items.length,
    });
    QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', width: 180, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, receiptNumber, totalAmount, paymentMethod, items.length, selectedCompany?.name, companyName]);

  const handlePrint = async () => {
    const change = Math.max(0, amountReceived - totalAmount);

    // Ensure QR is ready (re-generate synchronously if not)
    let qr = qrDataUrl;
    if (!qr) {
      try {
        qr = await QRCode.toDataURL(JSON.stringify({
          r: receiptNumber, t: totalAmount, p: paymentMethod,
        }), { errorCorrectionLevel: 'M', width: 180, margin: 1 });
      } catch { qr = ''; }
    }

    const itemsHtml = items.map(item => `
      <tr>
        <td style="padding:2px 0; font-size:12px;">${escapeHtml(item.itemName)}</td>
        <td style="padding:2px 4px; font-size:12px; text-align:center; width:34px;">${item.qty}</td>
        <td style="padding:2px 0; font-size:12px; text-align:right; width:60px;">${item.price.toFixed(2)}</td>
        <td style="padding:2px 0; font-size:12px; text-align:right; width:70px; font-weight:600;">${(item.price * item.qty).toFixed(2)}</td>
      </tr>
    `).join('');

    const receiptContent = `
      <div style="font-size: 12px; line-height: 1.4;">
        <div style="display:flex; justify-content:space-between; margin: 2px 0;">
          <span>Cashier:</span><span style="font-weight:600;">${escapeHtml(cashierName)}</span>
        </div>

        <div style="border-top:1px dashed #000; margin:6px 0;"></div>

        <table style="width:100%; border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:1px solid #000;">
              <th style="text-align:left; font-size:11px; padding:2px 0;">ITEM</th>
              <th style="text-align:center; font-size:11px; padding:2px 0; width:34px;">QTY</th>
              <th style="text-align:right; font-size:11px; padding:2px 0; width:60px;">PRICE</th>
              <th style="text-align:right; font-size:11px; padding:2px 0; width:70px;">TOTAL</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>

        <div style="border-top:1px dashed #000; margin:6px 0;"></div>

        <div style="display:flex; justify-content:space-between; font-size:16px; font-weight:700; margin:4px 0;">
          <span>TOTAL</span><span>KES ${totalAmount.toFixed(2)}</span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:12px; margin:2px 0;">
          <span>Payment:</span><span style="text-transform:uppercase;">${escapeHtml(paymentMethod)}</span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:12px; margin:2px 0;">
          <span>Received:</span><span>KES ${amountReceived.toFixed(2)}</span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:14px; font-weight:700; margin:4px 0;">
          <span>CHANGE</span><span>KES ${change.toFixed(2)}</span>
        </div>

        <div style="border-top:1px dashed #000; margin:6px 0;"></div>

        ${qr ? `<div style="text-align:center; margin:8px 0;">
          <img src="${qr}" alt="Receipt QR" style="width:120px; height:120px;" />
          <div style="font-size:10px; margin-top:2px;">SCAN TO VERIFY</div>
        </div>` : ''}

        <div style="text-align:center; font-size:11px; margin-top:6px;">
          <div style="font-weight:600;">THANK YOU FOR YOUR BUSINESS</div>
          <div style="font-size:10px; color:#444; margin-top:2px;">Goods sold are not returnable</div>
        </div>
      </div>
    `;

    const company = selectedCompany ? {
      id: selectedCompany.id,
      name: selectedCompany.name || companyName,
      pin_number: (selectedCompany as any).pin_number,
      customer_service_phone: (selectedCompany as any).customer_service_phone,
      logo_url: (selectedCompany as any).logo_url,
    } : { id: '', name: companyName };

    const htmlContent = generatePrintDocument(
      company,
      'TAX INVOICE',
      receiptNumber,
      receiptContent,
      { width: '300px', fontSize: '12px', showDateTime: true }
    );

    printDocument(htmlContent);
  };

  useEffect(() => {
    if (open && autoPrint && !hasPrinted.current) {
      hasPrinted.current = true;
      const timer = setTimeout(() => {
        handlePrint();
        setTimeout(() => onClose(), 400);
      }, 350);
      return () => clearTimeout(timer);
    }
    if (!open) {
      hasPrinted.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoPrint, qrDataUrl]);

  if (!open || autoPrint) return null;

  const change = Math.max(0, amountReceived - totalAmount);
  const currentDate = new Date();

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-sm w-full mx-4 max-h-[90vh] overflow-auto">
        <div className="flex items-center justify-between p-2 border-b sticky top-0 bg-white z-10">
          <h3 className="font-semibold text-sm uppercase">Receipt Preview</h3>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Receipt Preview — larger, clearer */}
        <div className="p-4 bg-white font-mono text-[12px] text-black">
          <div className="text-center mb-2">
            {selectedCompany && (selectedCompany as any).logo_url && (
              <div className="flex justify-center mb-1">
                <img
                  src={(selectedCompany as any).logo_url}
                  alt="Logo"
                  className="h-10 max-w-[100px] object-contain"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
            )}
            <div className="font-bold text-base">{selectedCompany?.name || companyName}</div>
            {(selectedCompany as any)?.customer_service_phone && (
              <div className="text-[11px]">TEL: {(selectedCompany as any).customer_service_phone}</div>
            )}
            {(selectedCompany as any)?.pin_number && (
              <div className="text-[11px]">PIN: {(selectedCompany as any).pin_number}</div>
            )}
            <div className="text-[11px] mt-1 font-semibold">TAX INVOICE</div>
          </div>

          <div className="border-t border-dashed border-black my-2" />

          <div className="flex justify-between"><span>Receipt #</span><span className="font-semibold">{receiptNumber}</span></div>
          <div className="flex justify-between"><span>Date</span><span>{currentDate.toLocaleDateString()}</span></div>
          <div className="flex justify-between"><span>Time</span><span>{currentDate.toLocaleTimeString()}</span></div>
          <div className="flex justify-between"><span>Cashier</span><span>{cashierName}</span></div>

          <div className="border-t border-dashed border-black my-2" />

          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-black">
                <th className="text-left py-1">ITEM</th>
                <th className="text-center py-1 w-8">QTY</th>
                <th className="text-right py-1 w-14">PRICE</th>
                <th className="text-right py-1 w-16">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={i}>
                  <td className="py-0.5">{item.itemName}</td>
                  <td className="text-center py-0.5">{item.qty}</td>
                  <td className="text-right py-0.5">{item.price.toFixed(2)}</td>
                  <td className="text-right py-0.5 font-semibold">{(item.price * item.qty).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-dashed border-black my-2" />

          <div className="flex justify-between font-bold text-[15px]">
            <span>TOTAL</span><span>KES {totalAmount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between"><span>Payment</span><span className="uppercase">{paymentMethod}</span></div>
          <div className="flex justify-between"><span>Received</span><span>KES {amountReceived.toFixed(2)}</span></div>
          <div className="flex justify-between font-bold"><span>CHANGE</span><span>KES {change.toFixed(2)}</span></div>

          <div className="border-t border-dashed border-black my-2" />

          {qrDataUrl && (
            <div className="text-center my-2">
              <img src={qrDataUrl} alt="Receipt QR" className="mx-auto w-28 h-28" />
              <div className="text-[10px] mt-1">SCAN TO VERIFY</div>
            </div>
          )}

          <div className="text-center text-[11px] mt-2">
            <div className="font-semibold">THANK YOU FOR YOUR BUSINESS</div>
            <div className="text-[10px] text-gray-600">Powered by GB PAWA POS</div>
          </div>
        </div>

        <div className="flex gap-2 p-2 border-t sticky bottom-0 bg-white">
          <Button variant="outline" onClick={onClose} className="flex-1 h-8 text-xs uppercase">CLOSE</Button>
          <Button onClick={handlePrint} className="flex-1 h-8 text-xs uppercase">
            <Printer className="h-3 w-3 mr-1" /> PRINT
          </Button>
        </div>
      </div>
    </div>
  );
};

function escapeHtml(s: string) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
