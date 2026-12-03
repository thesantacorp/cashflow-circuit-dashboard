
import React, { useRef, useState } from "react";
import { parseTransactionFile, csvCell } from "@/utils/transactionImport";
import { useTransactions } from "@/context/transaction";
import { useCurrency } from "@/context/CurrencyContext";
import { Button } from "@/components/ui/button";
import { Download, Upload, FileSpreadsheet } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Category, Transaction } from "@/types";

interface DataExportImportProps {
  showDialog?: boolean;
}

const DataExportImport: React.FC<DataExportImportProps> = ({ showDialog = true }) => {
  const { state, importData, replaceAllData } = useTransactions();
  const { currency } = useCurrency();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showReplaceDialog, setShowReplaceDialog] = useState(false);
  const [importedData, setImportedData] = useState<{ transactions: Transaction[], categories: Category[] }>({
    transactions: [],
    categories: []
  });

  const handleExportCSV = () => {
    try {
      const transactions = state.transactions.map(t => {
        const category = state.categories.find(c => c.id === t.categoryId);
        return {
          id: t.id,
          type: t.type,
          category: category?.name || "Unknown",
          amount: t.amount,
          description: t.description || "",
          date: new Date(t.date).toISOString().split('T')[0],
          emotion: t.emotionalState || "neutral",
          currency
        };
      });

      if (transactions.length === 0) {
        toast({
          title: "No data to export",
          description: "You don't have any transactions to export yet.",
          variant: "destructive"
        });
        return;
      }

      const headers = Object.keys(transactions[0]).join(',');

      const csvRows = transactions.map(t => Object.values(t).map(csvCell).join(','));

      const csvContent = [headers, ...csvRows].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.setAttribute('href', url);
      link.setAttribute('download', `stack_d_export_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Export successful",
        description: "Your data has been exported as a CSV file."
      });
    } catch (error) {
      console.error("Export error:", error);
      toast({
        title: "Export failed",
        description: "There was an error exporting your data.",
        variant: "destructive"
      });
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = /\.xlsx?$/i.test(file.name) ? await file.arrayBuffer() : await file.text();
      const transactions = parseTransactionFile(data, file.name, state.categories);

      setImportedData({
        transactions,
        categories: state.categories
      });
      setShowReplaceDialog(true);
    } catch (error) {
      console.error("Import error:", error);
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "There was an error importing your data.",
        variant: "destructive"
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleImportConfirm = (replace: boolean) => {
    if (replace) {
      replaceAllData({ ...state, ...importedData });
      toast({
        title: "Data replaced",
        description: `${importedData.transactions.length} transactions have replaced your existing data.`
      });
    } else {
      importData(importedData);
      toast({
        title: "Import successful",
        description: `${importedData.transactions.length} transactions have been added to your existing data.`
      });
    }
    setShowReplaceDialog(false);
    setImportedData({ transactions: [], categories: [] });
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2 mt-4">
        <Button
          variant="outline"
          className="flex items-center gap-2 text-foreground"
          onClick={handleExportCSV}
        >
          <Download className="h-4 w-4" />
          Export as CSV
        </Button>

        <Button
          variant="outline"
          className="flex items-center gap-2 text-foreground"
          onClick={handleImportClick}
        >
          <Upload className="h-4 w-4" />
          Import CSV / Excel
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportFile}
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
          />
        </Button>
      </div>

      <AlertDialog open={showReplaceDialog && showDialog} onOpenChange={setShowReplaceDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Import Options
            </AlertDialogTitle>
            <AlertDialogDescription>
              Found {importedData.transactions.length} transactions in your file.
              Do you want to replace all your existing data with the imported data,
              or add the imported data to your existing data?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowReplaceDialog(false)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleImportConfirm(false)}
              className="bg-primary hover:bg-primary/90"
            >
              Add to Existing
            </AlertDialogAction>
            <AlertDialogAction
              onClick={() => handleImportConfirm(true)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Replace All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default DataExportImport;
