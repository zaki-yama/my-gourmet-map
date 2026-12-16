type Props = {
  query: string
  count: number
  onClear: () => void
}

/** キーワード検索の件数表示と、検索結果を消すボタン */
export function SearchHits({ query, count, onClear }: Props) {
  return (
    <div className="search-hits">
      <span>
        「{query}」{count}件
      </span>
      <button type="button" aria-label="検索結果を消す" onClick={onClear}>
        ×
      </button>
    </div>
  )
}
