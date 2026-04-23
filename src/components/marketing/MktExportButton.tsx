import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, FileImage, FileText, Loader2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { toast } from '@/hooks/use-toast';

interface MktExportButtonProps {
  canvasRef: React.RefObject<HTMLDivElement>;
  titulo: string;
}

export function MktExportButton({ canvasRef, titulo }: MktExportButtonProps) {
  const [exporting, setExporting] = useState(false);

  const exportPNG = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(canvasRef.current, {
        useCORS: true,
        allowTaint: false,
        scale: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.download = `${titulo.replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast({ title: 'PNG exportado com sucesso!' });
    } catch (e: any) {
      toast({ title: 'Erro na exportação', description: e.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  const exportPDF = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(canvasRef.current, {
        useCORS: true,
        allowTaint: false,
        scale: 2,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const orientation = imgWidth > imgHeight ? 'l' : 'p';
      const pdf = new jsPDF({ orientation, unit: 'px', format: [imgWidth / 2, imgHeight / 2] });
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth / 2, imgHeight / 2);
      pdf.save(`${titulo.replace(/\s+/g, '_')}.pdf`);
      toast({ title: 'PDF exportado com sucesso!' });
    } catch (e: any) {
      toast({ title: 'Erro na exportação', description: e.message, variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={exporting}>
          {exporting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={exportPNG}>
          <FileImage className="h-4 w-4 mr-2" /> Exportar PNG
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportPDF}>
          <FileText className="h-4 w-4 mr-2" /> Exportar PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
