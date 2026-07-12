import { supabase } from '../lib/supabase'

function signInWithGoogle() {
  void supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
}

export function LoginScreen() {
  return (
    <div className="login-screen">
      <h1>My Gourmet Map</h1>
      <p>行きたい店・行った店を、自分だけの地図に。</p>
      <button type="button" className="login-button" onClick={signInWithGoogle}>
        Googleでログイン
      </button>
    </div>
  )
}
