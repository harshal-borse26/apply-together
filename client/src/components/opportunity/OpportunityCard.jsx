import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  formatDate,
  getDeadlineStatus,
  getDeadlineStatusLabel,
  opportunityPaths,
} from '../../utils/opportunity.utils.js';

const OpportunityCard = ({ opportunity, groupId, onEdit, onDelete, canEdit, canDelete }) => {
  const navigate = useNavigate();

  const status = getDeadlineStatus(opportunity.deadline);

  const openDetails = () => navigate(opportunityPaths.detail(groupId, opportunity.id));

  const handleEdit = (event) => {
    event.stopPropagation();
    onEdit?.(opportunity);
  };

  const handleDelete = (event) => {
    event.stopPropagation();
    onDelete?.(opportunity);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDetails();
    }
  };

  return (
    <article
      className="opportunity-card"
      onClick={openDetails}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`View ${opportunity.company} ${opportunity.role}`}
    >
      <div className="opportunity-card__header">
        <div className="opportunity-card__company-section">
          <h3 className="opportunity-card__company">{opportunity.company}</h3>
          <span className="opportunity-card__role">{opportunity.role}</span>
        </div>
        <span className={`status-badge status-badge--${status}`}>
          {getDeadlineStatusLabel(status)}
        </span>
      </div>

      <div className="opportunity-card__chips">
        {opportunity.location && (
          <span className="opportunity-card__chip">
            <span aria-hidden="true">📍</span>
            {opportunity.location}
          </span>
        )}
        <span
          className={`opportunity-card__chip opportunity-card__chip--type type-${opportunity.applicationType.toLowerCase()}`}
        >
          {opportunity.applicationType === 'LINK' ? '🔗 Link' : '📧 Email'}
        </span>
        <span className="opportunity-card__chip">
          <span aria-hidden="true">📅</span>
          {opportunity.deadline ? formatDate(opportunity.deadline) : 'No deadline'}
        </span>
      </div>

      {opportunity.description && (
        <p className="opportunity-card__description">{opportunity.description}</p>
      )}

      <div className="opportunity-card__footer">
        <span className="opportunity-card__creator">
          {opportunity.creator?.name ? `Added by ${opportunity.creator.name}` : ''}
        </span>

        {(canEdit || canDelete) && (
          <div className="opportunity-card__actions">
            {canEdit && (
              <button type="button" className="btn-ghost btn-sm" onClick={handleEdit}>
                Edit
              </button>
            )}
            {canDelete && (
              <button type="button" className="btn-ghost btn-sm btn-danger" onClick={handleDelete}>
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export default OpportunityCard;
