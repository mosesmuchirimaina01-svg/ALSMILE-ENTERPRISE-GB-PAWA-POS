import React from 'react';

interface Company {
  id: string;
  name: string;
  pin_number?: string;
  customer_service_phone?: string;
  logo_url?: string;
  phone?: string;
  address?: string;
  email?: string;
}

interface PrintableHeaderProps {
  company: Company | null;
  documentType?: string;
  documentNumber?: string;
  showLogo?: boolean;
  compact?: boolean;
}

export const PrintableHeader: React.FC<PrintableHeaderProps> = ({
  company,
  documentType,
  documentNumber,
  showLogo = true,
  compact = false
}) => {
  if (!company) return null;

  return (
    <div className={`text-center ${compact ? 'mb-2' : 'mb-4'}`}>
      {/* Company Logo */}
      {showLogo && company.logo_url && (
        <div className="flex justify-center mb-2">
          <img 
            src={company.logo_url} 
            alt={`${company.name} Logo`}
            className={compact ? "h-8 max-w-[100px] object-contain" : "h-12 max-w-[150px] object-contain"}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      )}
      
      {/* Company Name */}
      <div className={`font-bold ${compact ? 'text-sm' : 'text-lg'}`}>
        {company.name?.toUpperCase()}
      </div>
      
      {/* PIN Number */}
      {company.pin_number && (
        <div className={`${compact ? 'text-[10px]' : 'text-xs'} text-muted-foreground`}>
          PIN: {company.pin_number}
        </div>
      )}
      
      {/* Address */}
      {company.address && !compact && (
        <div className="text-xs text-muted-foreground">
          {company.address}
        </div>
      )}
      
      {/* Customer Service Phone */}
      {company.customer_service_phone && (
        <div className={`${compact ? 'text-[10px]' : 'text-xs'} text-muted-foreground`}>
          TEL: {company.customer_service_phone}
        </div>
      )}
      
      {/* Document Type & Number */}
      {documentType && (
        <div className={`${compact ? 'mt-1' : 'mt-2'} border-t border-dashed pt-1`}>
          <div className={`font-semibold ${compact ? 'text-xs' : 'text-sm'}`}>
            {documentType.toUpperCase()}
          </div>
          {documentNumber && (
            <div className={`${compact ? 'text-[10px]' : 'text-xs'} font-mono`}>
              #{documentNumber}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Utility function to generate print-only HTML with company header
export const generatePrintDocument = (
  company: Company | null,
  documentType: string,
  documentNumber: string,
  content: string,
  options: {
    width?: string;
    fontSize?: string;
    showDateTime?: boolean;
  } = {}
): string => {
  const { width = '280px', fontSize = '12px', showDateTime = true } = options;
  const now = new Date();
  
  const logoHtml = company?.logo_url 
    ? `<div style="text-align: center; margin-bottom: 8px;">
        <img src="${company.logo_url}" alt="Logo" style="height: 40px; max-width: 120px; object-fit: contain;" onerror="this.style.display='none'" />
       </div>`
    : '';

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${documentType} - ${documentNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Courier New', monospace;
            font-size: ${fontSize};
            padding: 10px;
            max-width: ${width};
            margin: 0 auto;
          }
          .header { text-align: center; margin-bottom: 10px; }
          .company-name { font-size: 16px; font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 8px 0; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; }
          .total { font-weight: bold; font-size: 14px; }
          .footer { text-align: center; margin-top: 15px; font-size: 10px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { text-align: left; padding: 2px 4px; }
          th { border-bottom: 1px solid #000; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          @media print {
            body { margin: 0; padding: 5px; }
            @page { margin: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          ${logoHtml}
          <div class="company-name">${company?.name?.toUpperCase() || 'COMPANY'}</div>
          ${company?.pin_number ? `<div style="font-size: 10px;">PIN: ${company.pin_number}</div>` : ''}
          ${company?.address ? `<div style="font-size: 10px;">${company.address}</div>` : ''}
          ${company?.customer_service_phone ? `<div style="font-size: 10px;">TEL: ${company.customer_service_phone}</div>` : ''}
        </div>
        
        <div class="divider"></div>
        
        <div class="header">
          <div style="font-weight: bold;">${documentType.toUpperCase()}</div>
          <div style="font-size: 10px;">#${documentNumber}</div>
          ${showDateTime ? `
            <div style="font-size: 10px;">
              ${now.toLocaleDateString()} ${now.toLocaleTimeString()}
            </div>
          ` : ''}
        </div>
        
        <div class="divider"></div>
        
        ${content}
        
        <div class="divider"></div>
        
        <div class="footer">
          <div>Thank you for your business!</div>
          <div style="margin-top: 4px; color: #666;">Powered by GB PAWA POS</div>
        </div>
      </body>
    </html>
  `;
};

// Function to print document
export const printDocument = (htmlContent: string): void => {
  const printWindow = window.open('', '', 'width=350,height=600');
  if (printWindow) {
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  }
};