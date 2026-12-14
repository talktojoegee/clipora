/** Copy aligned with clipora.ng (apps/www). */
export const siteConfig = {
  name: 'Clipora',
  tagline: 'Effortless cuts. Intelligent Studio.',
  description:
    'Clipora is a desktop app for Mac and Windows that pulls nuggets from long video, edits them in Studio, and saves finished cuts on your computer. Plans and credits stay with your account.',
  supportEmail: 'support@clipora.ng',
  siteUrl: 'https://clipora.ng',
} as const

export const landingNav = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features', end: false },
  { to: '/pricing', label: 'Pricing', end: false },
  { to: '/download', label: 'Download', end: false },
  { to: '/about', label: 'About', end: false },
] as const

export const legalLinks = [
  { href: 'https://clipora.ng/privacy', label: 'Privacy Policy' },
  { href: 'https://clipora.ng/terms', label: 'Terms & Conditions' },
  { href: 'https://clipora.ng/cookies', label: 'Cookies' },
  { href: 'https://clipora.ng/security', label: 'Security' },
] as const

export const featureBlocks = [
  {
    id: 'pull',
    title: 'Pull nuggets from a link or a file',
    summary:
      'Paste a YouTube link or choose a video on this Mac or PC. Clipora finds the moments worth keeping and returns clips with titles, quotes, scores, and times.',
    points: [
      'YouTube length and caption scan before a cut starts',
      'Local file upload for the cut service when you start from Home',
      'Category, duration menus, nugget count, and optional scan range',
      'Active jobs and history with Clips, Quotes, Summary, Transcript, and Audio',
    ],
  },
  {
    id: 'studio',
    title: 'Studio timeline on your computer',
    summary:
      'Shape the cut before it leaves this machine. Picture, sound, music, captions, and text sit on one timeline with a playhead that drives the preview.',
    points: [
      'Import video, stills, and MP3 onto linked tracks',
      'Split, delete, and cut close the gap',
      'Captions and branded text on the preview',
      'Save restores media, timeline, gallery, and playhead from the project folder',
    ],
  },
  {
    id: 'quotes',
    title: 'Quote graphics and thumbnails',
    summary:
      'Compose stills that still read when they are small. Keep the ones you like in Gallery, then place them on the picture lane.',
    points: [
      'Quote styles with brand colour, logo, and author lines',
      'Thumbnail layouts with headline and name',
      'Gallery and Uploads stay with the project on this computer',
    ],
  },
  {
    id: 'share',
    title: 'Download the finished cut',
    summary:
      'Open Share and save the picture, video, or song to this computer. Social posting stays closed until an account is connected.',
    points: [
      'Compose the cut with overlays for download',
      'Projects keep copies without touching the original media',
      'Reveal finished files in Finder or File Explorer',
    ],
  },
  {
    id: 'account',
    title: 'Plans and credits on your name',
    summary:
      'Starter, Creator, and Pro put credits on the account after checkout. Each cut spends the credit cost set in the admin portal.',
    points: [
      'Account sign-in on the desktop app and on the web',
      'Plan choice and credit packs on your account',
      'Profile, invoices, and credit balance on this account',
    ],
  },
  {
    id: 'recordings',
    title: 'Watch OBS recordings',
    summary:
      'Connect the OBS WebSocket on this computer. When a recording stops and watch is on, Clipora can open that file for the next cut.',
    points: [
      'Host and port for the local WebSocket server',
      'Desktop notifications for recording start, stop, and ready',
      'Original files stay where OBS or vMix saved them',
    ],
  },
] as const

export const aboutPoints = [
  {
    title: 'Local-first Studio',
    body: 'Projects and media copies live in a folder on this Mac or PC. Originals stay where you left them.',
  },
  {
    title: 'Real cuts from long video',
    body: 'A link or a local file starts a cut through your account. Finished pieces come back with words and times.',
  },
  {
    title: 'Credits you can see',
    body: 'Each clip spends the published credit cost. The balance sits on your account.',
  },
] as const

export const trustItems = ['macOS', 'Windows', 'YouTube links', 'Local files', 'OBS watch', 'Account plans'] as const

export const planPoints: Record<string, string[]> = {
  starter: ['Account credits after checkout', 'Pull from link or local file', 'Studio projects on this computer'],
  creator: ['Larger monthly clip allowance', 'Quotes, captions, and thumbnails', 'OBS recording watch'],
  pro: ['Largest published allowance', 'Priority for heavier cut jobs', 'Everything in Creator'],
}
