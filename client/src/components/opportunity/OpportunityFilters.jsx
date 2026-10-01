import React from 'react';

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
      <div className="filters-header">
        <h3 className="filters-title">
          Filters
          {activeCount > 0 && (
            <span className="filters-count">
              {activeCount} active
            </span>
          )}
        </h3>
        {activeCount > 0 && (
          <button type="button" className="btn-ghost btn-sm" onClick={onReset}>
            Reset all
          </button>
        )}
      </div>

      <div className="filters-grid">
        <div className="filter-group">
          <label className="filter-label" htmlFor="opportunity-search">Search</label>
          <input
            id="opportunity-search"
            type="search"
            className="filter-input"
            placeholder="Search company, role, description..."
            value={filters.search || ''}
            onChange={change('search')}
          />
        </div>

        <div className="filter-group">
          <label className="filter-label" htmlFor="opportunity-sort">Sort by</label>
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
        </div>

        <div className="filter-group">
          <label className="filter-label" htmlFor="opportunity-type">Application Type</label>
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
        </div>

        <div className="filter-group">
          <label className="filter-label" htmlFor="opportunity-deadline">Deadline Status</label>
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
        </div>
      </div>

      <div className="filters-footer">
        <span className="results-count">
          Showing {total} opportunit{total === 1 ? 'y' : 'ies'}
        </span>
      </div>
    </div>
  );
};

export default OpportunityFilters;
