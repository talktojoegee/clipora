import type { ReactElement } from 'react'
import { MineCard } from '@renderer/pages/mine/MineShell'

const steps = [
  'Paste a public YouTube link and scan it. Clipora reads the length and whether captions are listed. It does not download the video.',
  'Or switch to Local file and choose a video on this Mac. That file can be cut into nuggets.',
  'Set the category, the shortest and longest nugget, and how many to pull.',
  'Mine. Local nuggets open in Studio on a 9:16 timeline. A scanned link only lists the times.',
]

export function TutorialPage(): ReactElement {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-8 py-10">
      <header className="text-center">
        <h1 className="text-3xl font-semibold">Tutorial</h1>
        <p className="mt-2 text-sm text-[#8b93a7]">How Home mines a video.</p>
      </header>
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step}>
            <MineCard>
              <p className="text-xs font-semibold tracking-wide text-primary">Step {index + 1}</p>
              <p className="mt-2 text-sm leading-6 text-[#d5dbea]">{step}</p>
            </MineCard>
          </li>
        ))}
      </ol>
    </div>
  )
}
