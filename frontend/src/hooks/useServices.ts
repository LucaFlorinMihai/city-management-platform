import { useAuth0 } from '@auth0/auth0-react'
import { useQueryClient } from '@tanstack/react-query'
import { Client } from '@stomp/stompjs'
import { useEffect, useState } from 'react'
import { apiBaseUrl, setTokenGetter, syncUser } from '../api'
import type { User } from '../types'

function resolveWsUrl(): string {
  if (apiBaseUrl) {
    return apiBaseUrl.replace(/^http/, 'ws') + '/ws'
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws`
}

export function useServices() {
  const auth = useAuth0()
  const client = useQueryClient()
  const [profile, setProfile] = useState<User | null>(null)

  useEffect(() => {
    setTokenGetter(async () => auth.isAuthenticated ? auth.getAccessTokenSilently() : undefined)
  }, [auth.isAuthenticated, auth.getAccessTokenSilently])

  useEffect(() => {
    if (!auth.isAuthenticated) { setProfile(null); return }
    syncUser({ email: auth.user?.email, fullName: auth.user?.name }).then(setProfile).catch(() => setProfile(null))
  }, [auth.isAuthenticated, auth.user?.sub, auth.user?.email, auth.user?.name])

  useEffect(() => {
    const wsUrl = resolveWsUrl()
    const socket = new Client({
      brokerURL: wsUrl,
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        window.dispatchEvent(new CustomEvent('connection-state', { detail: true }))
        socket.subscribe('/topic/incidents', message => {
          const event = message.body || 'Actualizare nouă în registrul sesizărilor.'
          window.dispatchEvent(new CustomEvent('incident-alert', { detail: event }))
          for (const key of ['incidents', 'trending', 'incident', 'departments', 'hotspots']) client.invalidateQueries({ queryKey: [key] })
        })
      },
      onWebSocketClose: () => window.dispatchEvent(new CustomEvent('connection-state', { detail: false })),
      onWebSocketError: () => window.dispatchEvent(new CustomEvent('connection-state', { detail: false })),
    })
    socket.activate()
    return () => { void socket.deactivate() }
  }, [client])

  return { ...auth, profile, role: profile?.role ?? 'CITIZEN' }
}
