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
        <div className="opportunity-card__status">
          <span className={`status-badge status-badge--${status}`}>
            {getDeadlineStatusLabel(status)}
          </span>
        </div>
      </div>

      {opportunity.location && (
        <div className="opportunity-card__location">
          <span className="location-icon" aria-hidden="true">📍</span>
          <span>{opportunity.location}</span>
        </div>
      )}

      {opportunity.description && (
        <p className="opportunity-card__description">{opportunity.description}</p>
      )}

      <div className="opportunity-card__footer">
        <div className="opportunity-card__details">
          <span className="opportunity-card__deadline">
            📅 {opportunity.deadline ? formatDate(opportunity.deadline) : 'No deadline'}
          </span>
          <span className={`opportunity-card__type type-${opportunity.applicationType.toLowerCase()}`}>
            {opportunity.applicationType === 'LINK' ? '🔗 Link' : '📧 Email'}
          </span>
          {opportunity.creator?.name && (
            <span className="opportunity-card__creator">Added by {opportunity.creator.name}</span>
          )}
        </div>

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
