import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ProjectListQuery, ProjectSummary } from '@shared/schemas/ipc'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import { openProjectSession } from '@renderer/services/project-session'
import { SelectMenu } from '@renderer/components/SelectMenu'
import { TabBack } from '@renderer/components/TabBack'
import { useEditorStore } from '@renderer/stores/editor-store'

type LibraryFilter = NonNullable<Exclude<ProjectListQuery, null | undefined>>

const emptyFilter: LibraryFilter = { query: '', status: 'active', sort: 'updated' }

export function ProjectsPage(): ReactElement {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [insetTop, setInsetTop] = useState(16)
  const [filter, setFilter] = useState<LibraryFilter>(emptyFilter)
  const [draftName, setDraftName] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)

  useEffect(() => {
    const desktop = window.clipora
    if (!desktop) return
    void (async () => {
      const info = await unwrap(await desktop.app.getInfo())
      setInsetTop(info.chromeInsets.contentInsetTop)
    })()
  }, [])

  const projects = useQuery({
    queryKey: ['projects', filter],
    queryFn: async () => unwrap(await getDesktop().projects.list(filter)),
  })

  const refresh = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: ['projects'] })
  }

  const create = useMutation({
    mutationFn: async (name: string) => unwrap(await getDesktop().projects.create({ name })),
    onSuccess: async (project) => {
      setDraftName('')
      await refresh()
      useEditorStore.getState().clearSession()
      useEditorStore.getState().bindProject(project.id, project.name)
      useEditorStore.getState().setReturnTo('/projects')
      const desktop = window.clipora
      if (desktop) void desktop.preferences.set({ lastOpenedProjectId: project.id })
      navigate('/studio')
    },
  })

  const rename = useMutation({
    mutationFn: async (input: { id: string; name: string }) => unwrap(await getDesktop().projects.rename(input)),
    onSuccess: async () => {
      setRenamingId(null)
      await refresh()
    },
  })

  const duplicate = useMutation({
    mutationFn: async (id: string) => unwrap(await getDesktop().projects.duplicate({ id })),
    onSuccess: async (project) => {
      setNotice(`Duplicated as ${project.name}.`)
      await refresh()
    },
  })

  const archive = useMutation({
    mutationFn: async (id: string) => unwrap(await getDesktop().projects.archive({ id })),
    onSuccess: refresh,
  })

  const restore = useMutation({
    mutationFn: async (id: string) => unwrap(await getDesktop().projects.restore({ id })),
    onSuccess: refresh,
  })

  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await getDesktop().projects.delete({ id })),
    onSuccess: async () => {
      setPendingDeleteId(null)
      setNotice('Project deleted. Source files outside its folder were left untouched.')
      await refresh()
    },
  })

  async function openProject(project: ProjectSummary): Promise<void> {
    if (openingId) return
    setOpeningId(project.id)
    setNotice(null)
    try {
      await openProjectSession(project.id, project.name)
      navigate('/studio')
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'This project could not be opened.')
    } finally {
      setOpeningId(null)
    }
  }

  const busy = create.isPending || rename.isPending || duplicate.isPending || archive.isPending || restore.isPending || remove.isPending || openingId != null
  const failure = create.error ?? rename.error ?? duplicate.error ?? archive.error ?? restore.error ?? remove.error ?? projects.error

  return (
    <main className="flex h-full flex-col bg-background text-foreground">
      <header className="drag-region border-b border-border px-6 pb-4" style={{ paddingTop: insetTop + 8 }}>
        <div className="no-drag flex items-end justify-between gap-4 pl-16">
          <div>
            <TabBack className="mb-2" />
            <p className="text-xs tracking-[0.14em] text-muted uppercase">Clipora</p>
            <h1 className="text-xl font-semibold">Projects</h1>
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              const name = draftName.trim()
              if (name) create.mutate(name)
            }}
          >
            <input
              value={draftName}
              aria-label="New project name"
              placeholder="New project"
              className="h-9 w-56 rounded-lg border border-border bg-background-secondary px-3 text-sm outline-none"
              onChange={(event) => setDraftName(event.target.value)}
            />
            <button type="submit" className="h-9 rounded-lg bg-primary px-3 text-sm font-medium text-white disabled:opacity-40" disabled={busy || draftName.trim().length === 0}>
              Create
            </button>
          </form>
        </div>
      </header>

      <section className="flex items-center gap-3 px-6 py-3">
        <input
          value={filter.query}
          aria-label="Search projects"
          placeholder="Search"
          className="h-9 w-64 rounded-full border border-border bg-background-secondary px-4 text-sm outline-none"
          onChange={(event) => setFilter((current) => ({ ...current, query: event.target.value }))}
        />
        <FilterButton active={filter.status === 'active'} label="Active" onClick={() => setFilter((current) => ({ ...current, status: 'active' }))} />
        <FilterButton active={filter.status === 'archived'} label="Archived" onClick={() => setFilter((current) => ({ ...current, status: 'archived' }))} />
        <label className="ml-auto text-xs text-muted">
          Sort
          <SelectMenu
            label="Sort projects"
            value={filter.sort ?? 'updated'}
            className="ml-2 h-9 min-w-44 px-2 text-sm text-foreground"
            options={[
              { value: 'updated', label: 'Recently updated' },
              { value: 'created', label: 'Recently created' },
              { value: 'name', label: 'Name' },
            ]}
            onChange={(sort) => setFilter((current) => ({ ...current, sort: sort as LibraryFilter['sort'] }))}
          />
        </label>
      </section>

      {failure ? <p className="px-6 text-sm text-danger">{failure instanceof Error ? failure.message : 'The project library failed.'}</p> : null}
      {notice ? <p className="px-6 text-sm text-primary-secondary">{notice}</p> : null}

      <section className="min-h-0 flex-1 overflow-auto px-6 pb-6">
        {projects.isLoading ? <p className="text-sm text-muted">Loading projects…</p> : null}
        {projects.data?.length === 0 ? (
          <p className="mt-8 text-sm text-muted">No projects in this view. Create one to keep its folder, edits and later exports.</p>
        ) : null}
        <ul className="grid gap-3">
          {projects.data?.map((project) => (
            <li key={project.id} className="flex items-center justify-between gap-4 rounded-xl border border-border bg-panel px-4 py-3">
              <div className="min-w-0">
                {renamingId === project.id ? (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const name = renameDraft.trim()
                      if (name) rename.mutate({ id: project.id, name })
                    }}
                  >
                    <input
                      value={renameDraft}
                      aria-label="Project name"
                      className="h-8 rounded-md border border-border bg-background px-2 text-sm outline-none"
                      onChange={(event) => setRenameDraft(event.target.value)}
                    />
                    <button type="submit" className="text-sm text-primary-secondary">
                      Save
                    </button>
                  </form>
                ) : (
                  <button type="button" className="truncate text-left text-sm font-medium" disabled={busy} onClick={() => void openProject(project)}>
                    {project.name}
                  </button>
                )}
                <p className="mt-1 text-xs text-muted">
                  {project.status} · {project.clipCount} clips
                  {openingId === project.id ? ' · Opening…' : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs">
                <button type="button" className="rounded-md px-2 py-1 hover:bg-white/6 disabled:opacity-40" disabled={busy} onClick={() => void openProject(project)}>
                  {openingId === project.id ? 'Opening…' : 'Open'}
                </button>
                <button
                  type="button"
                  className="rounded-md px-2 py-1 hover:bg-white/6"
                  onClick={() => {
                    setRenamingId(project.id)
                    setRenameDraft(project.name)
                  }}
                >
                  Rename
                </button>
                <button type="button" className="rounded-md px-2 py-1 hover:bg-white/6" disabled={busy} onClick={() => duplicate.mutate(project.id)}>
                  Duplicate
                </button>
                {project.status === 'archived' ? (
                  <button type="button" className="rounded-md px-2 py-1 hover:bg-white/6" disabled={busy} onClick={() => restore.mutate(project.id)}>
                    Restore
                  </button>
                ) : (
                  <button type="button" className="rounded-md px-2 py-1 hover:bg-white/6" disabled={busy} onClick={() => archive.mutate(project.id)}>
                    Archive
                  </button>
                )}
                {pendingDeleteId === project.id ? (
                  <button type="button" className="rounded-md px-2 py-1 text-danger hover:bg-white/6" disabled={busy} onClick={() => remove.mutate(project.id)}>
                    Confirm delete
                  </button>
                ) : (
                  <button type="button" className="rounded-md px-2 py-1 text-danger hover:bg-white/6" onClick={() => setPendingDeleteId(project.id)}>
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

function FilterButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }): ReactElement {
  return (
    <button type="button" className={`h-9 rounded-full px-3 text-sm ${active ? 'bg-primary text-white' : 'bg-background-secondary text-muted'}`} onClick={onClick}>
      {label}
    </button>
  )
}
