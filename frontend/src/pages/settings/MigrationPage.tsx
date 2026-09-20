import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/hooks/useToast'
import { exportMigrationData, importMigrationData, importRemoteMigration } from '@/api/migration'
import type { MigrationExportDto, MigrationSummaryDto } from '@/types/api'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Download, Upload, Globe, CheckCircle2, FileJson, ArrowRight } from 'lucide-react'

export function MigrationPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  // State for file import
  const [jsonText, setJsonText] = useState('')
  const [importSummary, setImportSummary] = useState<MigrationSummaryDto | null>(null)

  // State for remote migration
  const [remoteUrl, setRemoteUrl] = useState('')
  const [remoteToken, setRemoteToken] = useState('')
  const [remoteEmail, setRemoteEmail] = useState('')
  const [remotePassword, setRemotePassword] = useState('')

  // Export Mutation
  const exportMutation = useMutation({
    mutationFn: exportMigrationData,
    onSuccess: (data) => {
      const jsonString = JSON.stringify(data, null, 2)
      const blob = new Blob([jsonString], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `saldo-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      toast({
        title: t('settings.migration.exportSuccessTitle'),
        description: t('settings.migration.exportSuccessDescription'),
      })
    },
    onError: (err: any) => {
      toast({
        title: t('settings.migration.exportErrorTitle'),
        description: err.message || t('settings.migration.exportErrorDescription'),
        variant: 'destructive',
      })
    },
  })

  // File / Text Import Mutation
  const importMutation = useMutation({
    mutationFn: (payload: MigrationExportDto) => importMigrationData(payload),
    onSuccess: (summary) => {
      setImportSummary(summary)
      toast({
        title: t('settings.migration.importSuccessTitle'),
        description: summary.message,
      })
      queryClient.invalidateQueries()
    },
    onError: (err: any) => {
      toast({
        title: t('settings.migration.importErrorTitle'),
        description: err.response?.data?.message || err.message || t('settings.migration.importErrorDescription'),
        variant: 'destructive',
      })
    },
  })

  // Remote Sync Mutation
  const remoteMutation = useMutation({
    mutationFn: () => importRemoteMigration({
      remoteUrl,
      token: remoteToken.trim() || undefined,
      email: remoteEmail.trim() || undefined,
      password: remotePassword || undefined,
    }),
    onSuccess: (summary) => {
      setImportSummary(summary)
      toast({
        title: t('settings.migration.remoteSuccessTitle'),
        description: summary.message,
      })
      queryClient.invalidateQueries()
    },
    onError: (err: any) => {
      toast({
        title: t('settings.migration.remoteErrorTitle'),
        description: err.response?.data?.message || err.message || t('settings.migration.remoteErrorDescription'),
        variant: 'destructive',
      })
    },
  })

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string
        setJsonText(text)
        const parsed = JSON.parse(text)
        importMutation.mutate(parsed)
      } catch {
        toast({
          title: t('settings.migration.invalidFileTitle'),
          description: t('settings.migration.invalidFileDescription'),
          variant: 'destructive',
        })
      }
    }
    reader.readAsText(file)
  }

  const handleManualImport = () => {
    try {
      const parsed = JSON.parse(jsonText)
      importMutation.mutate(parsed)
    } catch {
      toast({
        title: t('settings.migration.invalidJsonTitle'),
        description: t('settings.migration.invalidJsonDescription'),
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('settings.migration.title')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('settings.migration.subtitle')}
        </p>
      </div>

      {importSummary && (
        <Card className="border-emerald-500/50 bg-emerald-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" /> {t('settings.migration.resultTitle')}
            </CardTitle>
            <CardDescription>{importSummary.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-background rounded-lg border">
                <div className="text-2xl font-bold text-primary">{importSummary.contactsImported}</div>
                <div className="text-xs text-muted-foreground">{t('settings.migration.contacts')}</div>
              </div>
              <div className="p-3 bg-background rounded-lg border">
                <div className="text-2xl font-bold text-primary">{importSummary.cardsImported}</div>
                <div className="text-xs text-muted-foreground">{t('settings.migration.cards')}</div>
              </div>
              <div className="p-3 bg-background rounded-lg border">
                <div className="text-2xl font-bold text-primary">{importSummary.debtsImported}</div>
                <div className="text-xs text-muted-foreground">{t('settings.migration.debts')}</div>
              </div>
              <div className="p-3 bg-background rounded-lg border">
                <div className="text-2xl font-bold text-primary">{importSummary.paymentsImported}</div>
                <div className="text-xs text-muted-foreground">{t('settings.migration.payments')}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: Export */}
        <Card>
          <CardHeader>
            <div className="p-2 w-fit rounded-lg bg-primary/10 text-primary mb-2">
              <Download className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg">{t('settings.migration.exportTitle')}</CardTitle>
            <CardDescription>
              {t('settings.migration.exportDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              {t('settings.migration.exportNote')}
            </p>
          </CardContent>
          <CardFooter>
            <Button
              className="gap-2 w-full"
              onClick={() => exportMutation.mutate()}
              disabled={exportMutation.isPending}
            >
              <Download className="h-4 w-4" />
              {exportMutation.isPending ? t('settings.migration.exporting') : t('settings.migration.exportButton')}
            </Button>
          </CardFooter>
        </Card>

        {/* Card 2: Direct Remote Migration */}
        <Card className="border-primary/40 bg-gradient-to-br from-background to-primary/5">
          <CardHeader>
            <div className="p-2 w-fit rounded-lg bg-primary/10 text-primary mb-2">
              <Globe className="h-5 w-5" />
            </div>
            <CardTitle className="text-lg">{t('settings.migration.remoteTitle')}</CardTitle>
            <CardDescription>
              {t('settings.migration.remoteDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">{t('settings.migration.remoteUrlLabel')}</Label>
              <Input
                value={remoteUrl}
                onChange={e => setRemoteUrl(e.target.value)}
                placeholder="https://saldo.example.com"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t('settings.migration.remoteTokenLabel')}</Label>
              <Input
                type="password"
                value={remoteToken}
                onChange={e => setRemoteToken(e.target.value)}
                placeholder={t('settings.migration.remoteTokenPlaceholder')}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">{t('settings.migration.email')}</Label>
                <Input
                  type="email"
                  value={remoteEmail}
                  onChange={e => setRemoteEmail(e.target.value)}
                  placeholder={t('settings.migration.emailPlaceholder')}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t('settings.migration.password')}</Label>
                <Input
                  type="password"
                  value={remotePassword}
                  onChange={e => setRemotePassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button
              className="gap-2 w-full"
              onClick={() => remoteMutation.mutate()}
              disabled={remoteMutation.isPending || (!remoteToken && (!remoteEmail || !remotePassword))}
            >
              <ArrowRight className="h-4 w-4" />
              {remoteMutation.isPending ? t('settings.migration.remoteSyncing') : t('settings.migration.remoteButton')}
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Card 3: File or JSON Upload */}
      <Card>
        <CardHeader>
          <div className="p-2 w-fit rounded-lg bg-primary/10 text-primary mb-2">
            <FileJson className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">{t('settings.migration.importTitle')}</CardTitle>
          <CardDescription>
            {t('settings.migration.importDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Label
              htmlFor="json-file-input"
              className="cursor-pointer border-2 border-dashed rounded-lg p-4 flex-1 flex flex-col items-center justify-center gap-1 hover:border-primary/50 transition-colors"
            >
              <Upload className="h-6 w-6 text-muted-foreground" />
              <span className="text-sm font-medium">{t('settings.migration.importFileLabel')}</span>
              <span className="text-xs text-muted-foreground">{t('settings.migration.importFileFormats')}</span>
              <input
                id="json-file-input"
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleFileUpload}
              />
            </Label>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('settings.migration.importPasteLabel')}</Label>
            <Textarea
              rows={4}
              placeholder='{ "contacts": [...], "debts": [...] }'
              value={jsonText}
              onChange={e => setJsonText(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
        </CardContent>
        <CardFooter className="flex justify-end">
          <Button
            variant="secondary"
            onClick={handleManualImport}
            disabled={importMutation.isPending || !jsonText.trim()}
          >
            {importMutation.isPending ? t('settings.migration.importing') : t('settings.migration.importButton')}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

export default MigrationPage
