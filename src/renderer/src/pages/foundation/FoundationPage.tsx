import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Film, FolderOpen, PanelLeft } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { APP_TAGLINE } from '@shared/constants/app'
import { formatBytes } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import { useWorkspaceStore } from '@renderer/stores/workspace-store'
import type { AppInfo } from '@shared/types/desktop'

function Logo(): ReactElement {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#7047F5" />
      <path d="M13 10.2v11.6l9.2-5.8L13 10.2z" fill="white" />
    </svg>
  )
}

function statusTone(status: string): string {
  if (status === 'ready' || status === 'found') return 'bg-success'
  if (status === 'not-found' || status === 'error' || status === 'not-configured' || status === 'not-connected') {
    return 'bg-warning'
  }
  return 'bg-muted'
}

function StatusCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string
  value: string
  detail: string
  tone: string
}): ReactElement {
  return (
    <article className="rounded-lg border border-border bg-panel p-4">
      <div className="flex items-center gap-2">
        <span className={cn('size-2 rounded-full', tone)} aria-hidden="true" />
        <h2 className="text-xs font-medium tracking-wide text-muted uppercase">{label}</h2>
      </div>
      <p className="mt-3 text-sm font-medium text-foreground">{value}</p>
      <p className="mt-1 text-sm text-muted">{detail}</p>
    </article>
  )
}

function loadingLabel(status: string): string {
  if (status === 'ready') return 'Ready'
  if (status === 'found') return 'Found'
  if (status === 'not-found') return 'Not found'
  if (status === 'not-configured') return 'Not configured'
  if (status === 'configured-unverified') return 'Not verified'
  if (status === 'not-connected') return 'Not connected'
  if (status === 'error') return 'Unavailable'
  return status
}

export function FoundationPage(): ReactElement {
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)
  const sidebarCollapsed = useWorkspaceStore((state) => state.sidebarCollapsed)
  const setSidebarCollapsed = useWorkspaceStore((state) => state.setSidebarCollapsed)
  const selectedVideos = useWorkspaceStore((state) => state.selectedVideos)
  const setSelectedVideos = useWorkspaceStore((state) => state.setSelectedVideos)

  const infoQuery = useQuery({
    queryKey: ['app-info'],
    queryFn: async () => unwrap(await getDesktop().app.getInfo()),
  })

  const preferencesQuery = useQuery({
    queryKey: ['preferences'],
    queryFn: async () => unwrap(await getDesktop().preferences.get()),
  })

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: async () => unwrap(await getDesktop().projects.list()),
  })

  useEffect(() => {
    if (preferencesQuery.data) setSidebarCollapsed(preferencesQuery.data.sidebarCollapsed)
  }, [preferencesQuery.data, setSidebarCollapsed])

  const savePreferences = useMutation({
    mutationFn: async (sidebar: boolean) => unwrap(await getDesktop().preferences.set({ sidebarCollapsed: sidebar })),
    onSuccess: async (preferences) => {
      setSidebarCollapsed(preferences.sidebarCollapsed)
      await queryClient.setQueryData(['preferences'], preferences)
      setActionError(null)
    },
    onError: (error: Error) => {
      setActionError(error.message)
    },
  })

  const insetTop = infoQuery.data?.chromeInsets.contentInsetTop ?? 16

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <header
        className="drag-region flex items-center justify-between border-b border-border bg-sidebar px-5"
        style={{ paddingTop: insetTop, minHeight: 56 + insetTop }}
      >
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <p className="text-sm font-semibold">Clipora</p>
            <p className="text-xs text-muted">{APP_TAGLINE}</p>
          </div>
        </div>
        <p className="no-drag text-xs text-muted">{infoQuery.data ? `v${infoQuery.data.version}` : 'Starting'}</p>
      </header>

      <main className="min-h-0 flex-1 overflow-auto px-6 py-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Desktop studio</h1>
              <p className="mt-1 max-w-2xl text-sm text-muted">
                The application shell is connected to the local runtime. Project screens, the editor, and publishing
                come next. Services below report their real status.
              </p>
            </div>
            <button
              type="button"
              className="no-drag inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-secondary"
              onClick={() => {
                void (async () => {
                  try {
                    const selection = await unwrap(await getDesktop().dialog.openVideos())
                    if (!selection.canceled) setSelectedVideos(selection.files)
                    setActionError(null)
                  } catch (error) {
                    setActionError(error instanceof Error ? error.message : 'The file dialog could not be opened.')
                  }
                })()
              }}
            >
              <FolderOpen className="size-4" aria-hidden="true" />
              Import videos
            </button>
          </section>

          {actionError ? (
            <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
              {actionError}
            </p>
          ) : null}

          {infoQuery.isPending ? (
            <p className="text-sm text-muted">Reading the desktop runtime…</p>
          ) : null}

          {infoQuery.isError ? (
            <section className="rounded-lg border border-danger/40 bg-panel p-4">
              <h2 className="text-sm font-medium">Runtime unavailable</h2>
              <p className="mt-1 text-sm text-muted">{infoQuery.error.message}</p>
              <button
                type="button"
                className="mt-3 rounded-lg border border-border px-3 py-1.5 text-sm"
                onClick={() => void infoQuery.refetch()}
              >
                Retry
              </button>
            </section>
          ) : null}

          {infoQuery.data ? <RuntimeGrid info={infoQuery.data} /> : null}

          <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
            <article className="rounded-lg border border-border bg-panel p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-medium">Projects</h2>
                  <p className="mt-1 text-sm text-muted">Stored in the local SQLite database.</p>
                </div>
                <Film className="size-4 text-muted" aria-hidden="true" />
              </div>
              {projectsQuery.isPending ? <p className="mt-4 text-sm text-muted">Loading projects…</p> : null}
              {projectsQuery.isError ? (
                <p className="mt-4 text-sm text-danger">{projectsQuery.error.message}</p>
              ) : null}
              {projectsQuery.data && projectsQuery.data.length === 0 ? (
                <p className="mt-4 rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted">
                  No projects yet. Imported videos stay in this session until project creation is added.
                </p>
              ) : null}
              {projectsQuery.data && projectsQuery.data.length > 0 ? (
                <ul className="mt-4 divide-y divide-border">
                  {projectsQuery.data.map((project) => (
                    <li key={project.id} className="flex items-center justify-between py-2 text-sm">
                      <span>{project.name}</span>
                      <span className="text-muted">{project.status}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>

            <article className="rounded-lg border border-border bg-panel p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-medium">Workspace preference</h2>
                  <p className="mt-1 text-sm text-muted">Saved on this computer for the sidebar in later screens.</p>
                </div>
                <PanelLeft className="size-4 text-muted" aria-hidden="true" />
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sidebarCollapsed}
                disabled={preferencesQuery.isPending || preferencesQuery.isError || savePreferences.isPending}
                className={cn(
                  'mt-4 flex w-full items-center justify-between rounded-lg border border-border bg-background-secondary px-3 py-2 text-left text-sm',
                  (preferencesQuery.isPending || savePreferences.isPending) && 'opacity-60',
                )}
                onClick={() => savePreferences.mutate(!sidebarCollapsed)}
              >
                <span>Start with the sidebar collapsed</span>
                <span
                  className={cn(
                    'relative h-5 w-9 rounded-full transition-colors',
                    sidebarCollapsed ? 'bg-primary' : 'bg-border',
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      'absolute top-0.5 size-4 rounded-full bg-white transition-transform',
                      sidebarCollapsed ? 'translate-x-4' : 'translate-x-0.5',
                    )}
                  />
                </span>
              </button>
              {preferencesQuery.isError ? (
                <p className="mt-3 text-sm text-danger">{preferencesQuery.error.message}</p>
              ) : null}
              {savePreferences.isPending ? <p className="mt-3 text-sm text-muted">Saving preference…</p> : null}
            </article>
          </section>

          <section className="rounded-lg border border-border bg-panel p-4">
            <h2 className="text-sm font-medium">Selected videos</h2>
            <p className="mt-1 text-sm text-muted">
              Chosen through the system file dialog. Duration and resolution stay empty until FFprobe is wired up.
            </p>
            {selectedVideos.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Nothing selected.</p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {selectedVideos.map((file) => (
                  <li key={file.path} className="flex items-center justify-between gap-4 py-2 text-sm">
                    <span className="min-w-0 truncate">{file.name}</span>
                    <span className="shrink-0 text-muted">
                      {file.extension.toUpperCase() || 'FILE'} · {formatBytes(file.sizeBytes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

function RuntimeGrid({ info }: { info: AppInfo }): ReactElement {
  const credentialValue = info.credentials.encryptionAvailable ? 'Encryption available' : 'Encryption unavailable'

  return (
    <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <StatusCard
        label="Database"
        value={loadingLabel(info.database.status)}
        detail={info.database.status === 'ready' ? info.database.path : info.database.message}
        tone={statusTone(info.database.status)}
      />
      <StatusCard
        label="FFmpeg"
        value={loadingLabel(info.ffmpeg.status)}
        detail={info.ffmpeg.message}
        tone={statusTone(info.ffmpeg.status)}
      />
      <StatusCard
        label="AI runtime"
        value={loadingLabel(info.pythonSidecar.status)}
        detail={info.pythonSidecar.message}
        tone={statusTone(info.pythonSidecar.status)}
      />
      <StatusCard label="OBS Studio" value={loadingLabel(info.obs.status)} detail={info.obs.message} tone={statusTone(info.obs.status)} />
      <StatusCard
        label="Credentials"
        value={credentialValue}
        detail={info.credentials.message}
        tone={info.credentials.encryptionAvailable ? 'bg-success' : 'bg-warning'}
      />
      <StatusCard
        label="Hardware acceleration"
        value="Not probed"
        detail={`Candidates: ${info.hardware.candidates.join(', ')}.`}
        tone="bg-warning"
      />
    </section>
  )
}
