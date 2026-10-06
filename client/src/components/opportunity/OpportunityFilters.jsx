import React from 'react';

const SORT_LABELS = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  deadline: 'Deadline (soonest)',
  deadlineLatest: 'Deadline (latest)',
};

const TYPE_LABELS = {
  LINK: 'External link',
  EMAIL: 'Email application',
};

const STATUS_LABELS = {
  open: 'Open',
  closingSoon: 'Closing soon',
  noDeadline: 'No deadline',
  closed: 'Closed',
};

const OpportunityFilters = ({ filters, onFilterChange, onReset, total }) => {
  const activeCount = [
    filters.search,
    filters.applicationType,
    filters.deadlineStatus,
    filters.sort !== 'newest' ? filters.sort : '',
  ].filter(Boolean).length;

  const change = (key) => (event) => onFilterChange(key, event.target.value);

  return (
    <div className="opportunity-filters">
      {/* Header bar: Title, active count & results counter */}
      <div className="filters-header">
        <div className="filters-header__left">
          <div className="filters-title">
            <svg
              className="filters-title__icon"
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="4" y1="21" x2="4" y2="14" />
              <line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" />
              <line x1="20" y1="12" x2="20" y2="3" />
              <line x1="1" y1="14" x2="7" y2="14" />
              <line x1="9" y1="8" x2="15" y2="8" />
              <line x1="17" y1="16" x2="23" y2="16" />
            </svg>
            <span>Filter Opportunities</span>
          </div>

          {activeCount > 0 && (
            <span className="filters-badge">
              {activeCount} active
            </span>
          )}
        </div>

        <div className="filters-header__right">
          <span className="filters-results-count">
            Showing <strong>{total}</strong> opportunit{total === 1 ? 'y' : 'ies'}
          </span>
          {activeCount > 0 && (
            <button
              type="button"
              className="filters-clear-btn"
              onClick={onReset}
              title="Reset all filters"
            >
              <svg
                viewBox="0 0 24 24"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span>Reset all</span>
            </button>
          )}
        </div>
      </div>

      {/* Inputs Grid */}
      <div className="filters-grid">
        {/* Search */}
        <div className={`filter-group ${filters.search ? 'filter-group--active' : ''}`}>
          <label className="filter-label" htmlFor="opportunity-search">
            <span>Search</span>
            {filters.search && <span className="filter-active-dot" aria-hidden="true" />}
          </label>
          <div className="filter-input-wrap">
            <svg
              className="filter-input-icon"
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              id="opportunity-search"
              type="search"
              className="filter-input"
              placeholder="Search company, role, keywords..."
              value={filters.search || ''}
              onChange={change('search')}
              autoComplete="off"
            />
            {filters.search && (
              <button
                type="button"
                className="filter-input-clear"
                onClick={() => onFilterChange('search', '')}
                title="Clear search"
                aria-label="Clear search"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="13"
                  height="13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Sort */}
        <div className={`filter-group ${filters.sort !== 'newest' ? 'filter-group--active' : ''}`}>
          <label className="filter-label" htmlFor="opportunity-sort">
            <span>Sort By</span>
            {filters.sort !== 'newest' && <span className="filter-active-dot" aria-hidden="true" />}
          </label>
          <div className="filter-select-wrap">
            <svg
              className="filter-input-icon"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 6h18M6 12h12M10 18h4" />
            </svg>
            <select
              id="opportunity-sort"
              className="filter-select"
              value={filters.sort}
              onChange={change('sort')}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="deadline">Deadline (soonest)</option>
              <option value="deadlineLatest">Deadline (latest)</option>
            </select>
            <svg
              className="filter-chevron-icon"
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>

        {/* Application Type */}
        <div className={`filter-group ${filters.applicationType ? 'filter-group--active' : ''}`}>
          <label className="filter-label" htmlFor="opportunity-type">
            <span>Application Type</span>
            {filters.applicationType && <span className="filter-active-dot" aria-hidden="true" />}
          </label>
          <div className="filter-select-wrap">
            <svg
              className="filter-input-icon"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
            <select
              id="opportunity-type"
              className="filter-select"
              value={filters.applicationType || ''}
              onChange={change('applicationType')}
            >
              <option value="">All types</option>
              <option value="LINK">External link</option>
              <option value="EMAIL">Email</option>
            </select>
            <svg
              className="filter-chevron-icon"
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>

        {/* Deadline Status */}
        <div className={`filter-group ${filters.deadlineStatus ? 'filter-group--active' : ''}`}>
          <label className="filter-label" htmlFor="opportunity-deadline">
            <span>Deadline Status</span>
            {filters.deadlineStatus && <span className="filter-active-dot" aria-hidden="true" />}
          </label>
          <div className="filter-select-wrap">
            <svg
              className="filter-input-icon"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <select
              id="opportunity-deadline"
              className="filter-select"
              value={filters.deadlineStatus || ''}
              onChange={change('deadlineStatus')}
            >
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="closingSoon">Closing soon (7 days)</option>
              <option value="noDeadline">No deadline</option>
              <option value="closed">Closed</option>
            </select>
            <svg
              className="filter-chevron-icon"
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeCount > 0 && (
        <div className="filters-active-bar">
          <span className="filters-active-title">Active:</span>
          <div className="filters-active-chips">
            {filters.search && (
              <button
                type="button"
                className="filter-chip"
                onClick={() => onFilterChange('search', '')}
                title="Remove search query"
              >
                <span>&ldquo;{filters.search}&rdquo;</span>
                <span className="filter-chip__remove" aria-hidden="true">&times;</span>
              </button>
            )}
            {filters.sort !== 'newest' && (
              <button
                type="button"
                className="filter-chip"
                onClick={() => onFilterChange('sort', 'newest')}
                title="Reset sort to newest"
              >
                <span>Sort: {SORT_LABELS[filters.sort] || filters.sort}</span>
                <span className="filter-chip__remove" aria-hidden="true">&times;</span>
              </button>
            )}
            {filters.applicationType && (
              <button
                type="button"
                className="filter-chip"
                onClick={() => onFilterChange('applicationType', '')}
                title="Remove application type filter"
              >
                <span>Type: {TYPE_LABELS[filters.applicationType] || filters.applicationType}</span>
                <span className="filter-chip__remove" aria-hidden="true">&times;</span>
              </button>
            )}
            {filters.deadlineStatus && (
              <button
                type="button"
                className="filter-chip"
                onClick={() => onFilterChange('deadlineStatus', '')}
                title="Remove deadline status filter"
              >
                <span>Status: {STATUS_LABELS[filters.deadlineStatus] || filters.deadlineStatus}</span>
                <span className="filter-chip__remove" aria-hidden="true">&times;</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default OpportunityFilters;

