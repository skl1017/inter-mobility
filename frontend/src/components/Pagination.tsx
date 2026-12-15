type PaginationProps = {
  page: number
  pageCount: number
  onChange: (page: number) => void
}

// Previous and next buttons, disabled at the ends.
export function Pagination({ page, pageCount, onChange }: PaginationProps) {
  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        className="button button-secondary"
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Précédent
      </button>
      <span>
        Page {page} sur {pageCount}
      </span>
      <button
        className="button button-secondary"
        type="button"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
      >
        Suivant
      </button>
    </nav>
  )
}
