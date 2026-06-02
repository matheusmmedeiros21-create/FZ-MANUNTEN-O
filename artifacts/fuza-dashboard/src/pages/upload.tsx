import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2, ShieldAlert } from "lucide-react";
import { getGetMaintenanceSummaryQueryKey, getGetMaintenanceAlertsQueryKey, getGetClientsQueryKey } from "@workspace/api-client-react";

export default function UploadPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; records?: number } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  if (user?.role !== "admin") {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mb-4">
          <ShieldAlert size={24} className="text-red-600" />
        </div>
        <h2 className="text-lg font-semibold">Acesso restrito</h2>
        <p className="text-sm text-muted-foreground mt-2">
          Apenas administradores podem importar arquivos.
        </p>
      </div>
    );
  }

  const handleFile = (file: File) => {
    if (!file.name.match(/\.(xls|xlsx)$/i)) {
      setResult({ success: false, message: "Formato inválido. Use .xls ou .xlsx" });
      return;
    }
    setSelectedFile(file);
    setResult(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/upload/excel", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setResult({ success: true, message: json.message ?? "Importado com sucesso", records: json.recordsImported });
        setSelectedFile(null);
        // Invalidate all maintenance data
        queryClient.invalidateQueries({ queryKey: getGetMaintenanceSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMaintenanceAlertsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetClientsQueryKey() });
      } else {
        setResult({ success: false, message: json.error ?? "Erro ao importar arquivo" });
      }
    } catch {
      setResult({ success: false, message: "Falha na conexão com o servidor" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold">Importar Planilha</h1>
        <p className="text-sm text-muted-foreground">
          Substitua o arquivo Excel de manutenções. Todos os indicadores serão atualizados automaticamente.
        </p>
      </div>

      <Card className="border border-border">
        <CardHeader>
          <CardTitle className="text-base">Upload de arquivo Excel</CardTitle>
          <CardDescription>Formatos aceitos: .xls, .xlsx · Tamanho máximo: 50MB</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
              dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/30"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            data-testid="drop-zone"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xls,.xlsx"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
              data-testid="input-file"
            />
            <div className="flex flex-col items-center gap-3">
              {selectedFile ? (
                <>
                  <FileSpreadsheet size={40} className="text-green-500" />
                  <div>
                    <p className="font-medium text-sm">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {(selectedFile.size / 1024).toFixed(0)} KB · Clique para trocar
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <Upload size={36} className="text-muted-foreground" />
                  <div>
                    <p className="font-medium text-sm">Arraste o arquivo aqui</p>
                    <p className="text-xs text-muted-foreground mt-0.5">ou clique para selecionar</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {selectedFile && (
            <Button
              onClick={handleUpload}
              disabled={uploading}
              className="w-full"
              data-testid="button-upload"
            >
              {uploading ? (
                <><Loader2 size={16} className="animate-spin mr-2" />Importando...</>
              ) : (
                <><Upload size={16} className="mr-2" />Importar planilha</>
              )}
            </Button>
          )}

          {result && (
            <div className={`flex items-start gap-3 p-3 rounded-lg border text-sm ${
              result.success
                ? "bg-green-50 border-green-200 text-green-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}>
              {result.success
                ? <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5 text-green-600" />
                : <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-red-600" />
              }
              <div>
                <p className="font-medium">{result.message}</p>
                {result.records && (
                  <p className="text-xs mt-0.5">{result.records} registros importados com sucesso</p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border border-border bg-muted/30">
        <CardContent className="p-4">
          <p className="text-xs font-semibold mb-2 text-muted-foreground uppercase tracking-wide">Como funciona</p>
          <ul className="text-sm space-y-1.5 text-muted-foreground">
            <li className="flex items-start gap-2"><span className="text-primary font-bold">1.</span> Exporte o relatório do sistema de tarefas no formato Excel</li>
            <li className="flex items-start gap-2"><span className="text-primary font-bold">2.</span> Arraste ou selecione o arquivo .xls / .xlsx aqui</li>
            <li className="flex items-start gap-2"><span className="text-primary font-bold">3.</span> Clique em "Importar" — o sistema processa automaticamente</li>
            <li className="flex items-start gap-2"><span className="text-primary font-bold">4.</span> Todos os dashboards, alertas e rankings atualizam em tempo real</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
