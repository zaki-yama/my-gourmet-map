import { LoginScreen } from './components/LoginScreen'
import { MapScreen } from './components/MapScreen'
import { useSession } from './hooks/useSession'

function App() {
  const { session, loading } = useSession()

  if (loading) return null
  if (!session) return <LoginScreen />
  return <MapScreen />
}

export default App
