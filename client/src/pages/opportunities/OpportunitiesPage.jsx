import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ActiveGroupGuard from '../../components/common/ActiveGroupGuard.jsx';
import OpportunityCard from '../../components/opportunity/OpportunityCard.jsx';
import OpportunityFilters from '../../components/opportunity/OpportunityFilters.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { useOpportunity } from '../../context/OpportunityContext.jsx';
import { getApiErrorMessage } from '../../utils/apiError.js';
import { opportunityPaths } from '../../utils/opportunity.utils.js';

const OpportunitiesContent = () => {
  const { group } = useGroup();
  const { groupId } = useParams();
  const navigate = useNavigate();
  const {
    opportunities,
    pagination,
    filters,
    loading,
    error,
    refresh,
    setFilter,
    resetFilters,
    deleteOpportunity,
    canManageOpportunity,
  } = useOpportunity();

  const [actionError, setActionError] = useState('');

  const handleEdit = (opportunity) => {
    navigate(opportunityPaths.edit(groupId, opportunity.id));
  };

  const handleDelete = async (opportunity) => {
    const confirmed = window.confirm(
      `Delete the ${opportunity.company} opportunity? This cannot be undone.`
    );
    if (!confirmed) return;

    setActionError('');
    try {
      await deleteOpportunity(opportunity.id);
      await refresh();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete this opportunity.'));
    }
  };

  const hasResults = opportunities.length > 0;

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link className="crumbs__link" to="/home">Home</Link>
          <span className="crumbs__sep" aria-hidden="true">›</span>
          <span className="crumbs__current">Opportunities</span>
        </nav>

        <div className="page-header">
          <div className="page-header__copy">
            <span className="dash-kicker">Opportunity board</span>
            <div className="page-header__title">
              <h1 className="auth-title">Opportunities</h1>
            </div>
            <p className="auth-subtitle">
              Internships and jobs shared by {group?.name}
            </p>
          </div>
          <div className="page-header__actions">
            <Link className="btn-ghost" to="/my-applications">
              My Applications
            </Link>
            <Link className="btn-ghost" to="/resumes">
              Resumes
            </Link>
            <Link className="auth-submit" to={opportunityPaths.create(groupId)}>
              Add Opportunity
            </Link>
          </div>
        </div>

        <OpportunityFilters
          filters={filters}
          onFilterChange={setFilter}
          onReset={resetFilters}
          total={pagination.total}
        />

        {(error || actionError) && (
          <div className="auth-error" role="alert">
            {error || actionError}
            <button type="button" className="btn-ghost btn-sm" onClick={refresh}>
              Try again
            </button>
          </div>
        )}

        <div className="opportunities-grid">
          {loading && (
            <div className="loading-state">
              <div className="loading-spinner" />
              <p>Loading opportunities...</p>
            </div>
          )}

          {!loading && !error && !hasResults && (
            <div className="empty-state">
              <div className="empty-state__icon" aria-hidden="true">📋</div>
              <h3>No opportunities yet</h3>
              <p>
                {filters.search ||
                filters.applicationType ||
                filters.deadlineStatus ||
                filters.sort !== 'newest'
                  ? 'No opportunities match your filters.'
                  : 'Add the first opportunity for your group.'}
              </p>
              <Link className="auth-submit" to={opportunityPaths.create(groupId)}>
                Add Opportunity
              </Link>
            </div>
          )}

          {!loading && hasResults && (
            <>
              <div className="opportunities-grid__list">
                {opportunities.map((opportunity) => (
                  <OpportunityCard
                    key={opportunity.id}
                    opportunity={opportunity}
                    groupId={groupId}
                    canEdit={canManageOpportunity(opportunity)}
                    canDelete={canManageOpportunity(opportunity)}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <nav className="pagination" aria-label="Opportunities pages">
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={pagination.page <= 1}
                    onClick={() => setFilter('page', pagination.page - 1)}
                  >
                    Previous
                  </button>
                  <span className="pagination-info">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setFilter('page', pagination.page + 1)}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const OpportunitiesPage = () => (
  <ActiveGroupGuard>
    <OpportunitiesContent />
  </ActiveGroupGuard>
);

export default OpportunitiesPage;
