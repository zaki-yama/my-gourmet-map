import { AdvancedMarker, APIProvider, Map } from '@vis.gl/react-google-maps'
import { useState } from 'react'
import { supabase } from '../lib/supabase'

const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 }

type LatLng = { lat: number; lng: number }

export function MapScreen() {
  const [pin, setPin] = useState<LatLng | null>(null)

  return (
    <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
      <Map
        style={{ width: '100%', height: '100%' }}
        mapId="DEMO_MAP_ID"
        defaultCenter={TOKYO_STATION}
        defaultZoom={14}
        gestureHandling="greedy"
        onClick={(e) => setPin(e.detail.latLng)}
      >
        {pin && <AdvancedMarker position={pin} />}
      </Map>
      <button
        type="button"
        className="signout-button"
        onClick={() => void supabase.auth.signOut()}
      >
        ログアウト
      </button>
    </APIProvider>
  )
}
