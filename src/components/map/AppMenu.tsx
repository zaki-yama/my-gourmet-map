import { useState } from 'react'
import { supabase } from '../../lib/supabase'

type Props = {
  onOpenImport: () => void
}

/** 右上の「⋮」メニュー */
export function AppMenu({ onOpenImport }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-label="メニュー"
        onClick={() => setOpen(!open)}
      >
        ⋮
      </button>
      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="app-menu">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenImport()
              }}
            >
              Googleマップのリストを取り込む
            </button>
            <button type="button" onClick={() => void supabase.auth.signOut()}>
              ログアウト
            </button>
          </div>
        </>
      )}
    </>
  )
}
