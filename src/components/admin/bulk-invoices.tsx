import { useEffect,useState } from 'react';
import { FiDownload } from 'react-icons/fi';
import { toast } from 'sonner';
import { PDFDocument } from 'pdf-lib';
import { buildOrderInvoice,type InvoiceOrder } from '@/lib/order-invoice';
import { useBrand } from '@/lib/brand';
import { deliverFile } from '@/lib/download';
import { AButton } from '@/components/admin/ui';
export function BulkInvoices({orders}:{orders:InvoiceOrder[]}){
 const brand=useBrand();const [blob,setBlob]=useState<Blob|null>(null);const [error,setError]=useState(false);const [retry,setRetry]=useState(0);
 useEffect(()=>{let alive=true;setBlob(null);setError(false);if(!orders.length||orders.length>10)return;
 (async()=>{const combined=await PDFDocument.create();for(const order of orders){const invoice=await buildOrderInvoice(order,order.customer_name??'',brand);const pdf=await PDFDocument.load(await invoice.arrayBuffer());const pages=await combined.copyPages(pdf,pdf.getPageIndices());pages.forEach(p=>combined.addPage(p));}const bytes=await combined.save();if(alive)setBlob(new Blob([new Uint8Array(bytes).buffer],{type:'application/pdf'}));})().catch(()=>{if(alive)setError(true);});return()=>{alive=false;};
 },[orders,brand,retry]);
 return <AButton variant="ghost" disabled={orders.length>10||(!blob&&!error)} title="Prepare up to ten selected invoices into one PDF" onClick={()=>{if(error){setRetry(n=>n+1);return;}if(blob)void deliverFile(blob,'selected-order-invoices.pdf').catch(()=>toast.error('Invoice download failed.'));}}><FiDownload className="inline mr-2"/>{orders.length>10?'Select up to 10 invoices':error?'Retry invoices':blob?'Download selected invoices':'Preparing selected invoices…'}</AButton>;
}
