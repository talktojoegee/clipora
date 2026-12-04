import type { SocialPlatformId } from '@shared/schemas/ipc'
import { getPublisherApp, publisherSetupHint } from '../publisher-apps'
import type { SocialTokenBundle } from '../tokens'
import { captureOAuthRedirect } from './loopback'

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(text.slice(0, 200) || `HTTP ${response.status}`)
  }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

async function exchangeYoutube(code: string, redirectUri: string, clientId: string, clientSecret: string): Promise<SocialTokenBundle> {
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  })
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const json = await readJson(response)
  if (!response.ok) throw new Error(asString(json.error_description) || asString(json.error) || 'YouTube authorization failed.')
  const accessToken = asString(json.access_token)
  if (!accessToken) throw new Error('YouTube did not return an access token.')
  const channel = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const channelJson = await readJson(channel)
  const items = Array.isArray(channelJson.items) ? channelJson.items : []
  const first = items[0] as { id?: string; snippet?: { title?: string } } | undefined
  return {
    accessToken,
    refreshToken: asString(json.refresh_token) ?? undefined,
    expiresAt: typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : undefined,
    tokenType: asString(json.token_type) ?? undefined,
    scope: asString(json.scope) ?? undefined,
    displayName: first?.snippet?.title ?? 'YouTube',
    openId: first?.id,
  }
}

async function exchangeTikTok(code: string, redirectUri: string, clientKey: string, clientSecret: string): Promise<SocialTokenBundle> {
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  })
  const response = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const json = await readJson(response)
  const accessToken = asString(json.access_token)
  if (!response.ok || !accessToken) {
    throw new Error(asString(json.error_description) || asString(json.error) || 'TikTok authorization failed.')
  }
  const user = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const userJson = await readJson(user)
  const data = (userJson.data as { user?: { open_id?: string; display_name?: string; username?: string } } | undefined)?.user
  return {
    accessToken,
    refreshToken: asString(json.refresh_token) ?? undefined,
    expiresAt: typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : undefined,
    scope: asString(json.scope) ?? undefined,
    openId: data?.open_id ?? asString(json.open_id) ?? undefined,
    displayName: data?.display_name || data?.username || 'TikTok',
  }
}

async function exchangeMeta(code: string, redirectUri: string, appId: string, appSecret: string, platform: 'instagram' | 'facebook'): Promise<SocialTokenBundle> {
  const tokenUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token')
  tokenUrl.searchParams.set('client_id', appId)
  tokenUrl.searchParams.set('client_secret', appSecret)
  tokenUrl.searchParams.set('redirect_uri', redirectUri)
  tokenUrl.searchParams.set('code', code)
  const response = await fetch(tokenUrl)
  const json = await readJson(response)
  const shortToken = asString(json.access_token)
  if (!response.ok || !shortToken) throw new Error(asString(json.error_message) || 'Meta authorization failed.')

  const longUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token')
  longUrl.searchParams.set('grant_type', 'fb_exchange_token')
  longUrl.searchParams.set('client_id', appId)
  longUrl.searchParams.set('client_secret', appSecret)
  longUrl.searchParams.set('fb_exchange_token', shortToken)
  const longResponse = await fetch(longUrl)
  const longJson = await readJson(longResponse)
  const userToken = asString(longJson.access_token) ?? shortToken

  const pagesResponse = await fetch(`https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(userToken)}`)
  const pagesJson = await readJson(pagesResponse)
  const pages = Array.isArray(pagesJson.data) ? (pagesJson.data as Array<Record<string, unknown>>) : []
  const page = pages[0]
  if (!page) throw new Error('Connect a Facebook Page (and Instagram professional account for Reels) to this Meta login.')

  const pageId = asString(page.id)
  const pageAccessToken = asString(page.access_token)
  const pageName = asString(page.name)
  if (!pageId || !pageAccessToken) throw new Error('No Facebook Page token was returned.')

  const ig = page.instagram_business_account as { id?: string; username?: string } | undefined
  if (platform === 'instagram') {
    if (!ig?.id) throw new Error('This Facebook Page has no linked Instagram professional account.')
    return {
      accessToken: userToken,
      expiresAt: typeof longJson.expires_in === 'number' ? Date.now() + longJson.expires_in * 1000 : undefined,
      pageId,
      pageAccessToken,
      igUserId: ig.id,
      displayName: ig.username ? `@${ig.username}` : pageName ?? 'Instagram',
      openId: ig.id,
    }
  }

  return {
    accessToken: userToken,
    expiresAt: typeof longJson.expires_in === 'number' ? Date.now() + longJson.expires_in * 1000 : undefined,
    pageId,
    pageAccessToken,
    igUserId: ig?.id,
    displayName: pageName ?? 'Facebook',
    openId: pageId,
  }
}

async function exchangeLinkedIn(code: string, redirectUri: string, clientId: string, clientSecret: string): Promise<SocialTokenBundle> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
  })
  const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const json = await readJson(response)
  const accessToken = asString(json.access_token)
  if (!response.ok || !accessToken) throw new Error(asString(json.error_description) || 'LinkedIn authorization failed.')
  const me = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const meJson = await readJson(me)
  const sub = asString(meJson.sub)
  if (!sub) throw new Error('LinkedIn did not return a member id.')
  return {
    accessToken,
    expiresAt: typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : undefined,
    refreshToken: asString(json.refresh_token) ?? undefined,
    personUrn: `urn:li:person:${sub}`,
    displayName: asString(meJson.name) ?? 'LinkedIn',
    openId: sub,
  }
}

export async function connectPlatformOAuth(platform: SocialPlatformId): Promise<{
  displayName: string
  externalUserId: string | null
  scopes: string
  expiresAt: number | null
  tokens: SocialTokenBundle
}> {
  const appCreds = getPublisherApp(platform)
  if (!appCreds) throw new Error(publisherSetupHint(platform))

  const { clientId, clientSecret } = appCreds

  if (platform === 'youtube') {
    const captured = await captureOAuthRedirect({
      buildAuthorizeUrl: (redirectUri, state) => {
        const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
        url.searchParams.set('client_id', clientId)
        url.searchParams.set('redirect_uri', redirectUri)
        url.searchParams.set('response_type', 'code')
        url.searchParams.set('scope', 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly')
        url.searchParams.set('access_type', 'offline')
        url.searchParams.set('prompt', 'consent')
        url.searchParams.set('state', state)
        return url.toString()
      },
    })
    const tokens = await exchangeYoutube(captured.code, captured.redirectUri, clientId, clientSecret)
    return {
      displayName: tokens.displayName ?? 'YouTube',
      externalUserId: tokens.openId ?? null,
      scopes: tokens.scope ?? 'youtube.upload',
      expiresAt: tokens.expiresAt ?? null,
      tokens,
    }
  }

  if (platform === 'tiktok') {
    const captured = await captureOAuthRedirect({
      buildAuthorizeUrl: (redirectUri, state) => {
        const url = new URL('https://www.tiktok.com/v2/auth/authorize/')
        url.searchParams.set('client_key', clientId)
        url.searchParams.set('redirect_uri', redirectUri)
        url.searchParams.set('response_type', 'code')
        url.searchParams.set('scope', 'user.info.basic,video.upload,video.publish')
        url.searchParams.set('state', state)
        return url.toString()
      },
    })
    const tokens = await exchangeTikTok(captured.code, captured.redirectUri, clientId, clientSecret)
    return {
      displayName: tokens.displayName ?? 'TikTok',
      externalUserId: tokens.openId ?? null,
      scopes: tokens.scope ?? 'video.upload',
      expiresAt: tokens.expiresAt ?? null,
      tokens,
    }
  }

  if (platform === 'facebook' || platform === 'instagram') {
    const captured = await captureOAuthRedirect({
      buildAuthorizeUrl: (redirectUri, state) => {
        const url = new URL('https://www.facebook.com/v21.0/dialog/oauth')
        url.searchParams.set('client_id', clientId)
        url.searchParams.set('redirect_uri', redirectUri)
        url.searchParams.set('state', state)
        url.searchParams.set(
          'scope',
          'pages_show_list,pages_read_engagement,pages_manage_posts,pages_read_user_content,instagram_basic,instagram_content_publish,business_management',
        )
        return url.toString()
      },
    })
    const tokens = await exchangeMeta(captured.code, captured.redirectUri, clientId, clientSecret, platform)
    return {
      displayName: tokens.displayName ?? platform,
      externalUserId: tokens.openId ?? tokens.igUserId ?? tokens.pageId ?? null,
      scopes: 'pages_manage_posts,instagram_content_publish',
      expiresAt: tokens.expiresAt ?? null,
      tokens,
    }
  }

  const captured = await captureOAuthRedirect({
    buildAuthorizeUrl: (redirectUri, state) => {
      const url = new URL('https://www.linkedin.com/oauth/v2/authorization')
      url.searchParams.set('response_type', 'code')
      url.searchParams.set('client_id', clientId)
      url.searchParams.set('redirect_uri', redirectUri)
      url.searchParams.set('state', state)
      url.searchParams.set('scope', 'openid profile w_member_social')
      return url.toString()
    },
  })
  const tokens = await exchangeLinkedIn(captured.code, captured.redirectUri, clientId, clientSecret)
  return {
    displayName: tokens.displayName ?? 'LinkedIn',
    externalUserId: tokens.openId ?? null,
    scopes: 'openid profile w_member_social',
    expiresAt: tokens.expiresAt ?? null,
    tokens,
  }
}

export async function refreshPlatformTokens(platform: SocialPlatformId, tokens: SocialTokenBundle): Promise<SocialTokenBundle> {
  const appCreds = getPublisherApp(platform)
  if (!appCreds) return tokens

  if (platform === 'youtube' && tokens.refreshToken) {
    const body = new URLSearchParams({
      client_id: appCreds.clientId,
      client_secret: appCreds.clientSecret,
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
    })
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    const json = await readJson(response)
    const accessToken = asString(json.access_token)
    if (!response.ok || !accessToken) throw new Error('YouTube session expired. Reconnect the account.')
    return {
      ...tokens,
      accessToken,
      expiresAt: typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : tokens.expiresAt,
    }
  }

  if (platform === 'tiktok' && tokens.refreshToken) {
    const body = new URLSearchParams({
      client_key: appCreds.clientId,
      client_secret: appCreds.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
    })
    const response = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    const json = await readJson(response)
    const accessToken = asString(json.access_token)
    if (!response.ok || !accessToken) throw new Error('TikTok session expired. Reconnect the account.')
    return {
      ...tokens,
      accessToken,
      refreshToken: asString(json.refresh_token) ?? tokens.refreshToken,
      expiresAt: typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : tokens.expiresAt,
    }
  }

  if (platform === 'linkedin' && tokens.refreshToken) {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
      client_id: appCreds.clientId,
      client_secret: appCreds.clientSecret,
    })
    const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    const json = await readJson(response)
    const accessToken = asString(json.access_token)
    if (!response.ok || !accessToken) throw new Error('LinkedIn session expired. Reconnect the account.')
    return {
      ...tokens,
      accessToken,
      refreshToken: asString(json.refresh_token) ?? tokens.refreshToken,
      expiresAt: typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : tokens.expiresAt,
    }
  }

  if (!tokenFreshEnough(tokens)) {
    throw new Error(`${platform} session expired. Reconnect the account.`)
  }
  return tokens
}

function tokenFreshEnough(tokens: SocialTokenBundle): boolean {
  if (tokens.expiresAt == null) return true
  return tokens.expiresAt > Date.now() + 60_000
}
