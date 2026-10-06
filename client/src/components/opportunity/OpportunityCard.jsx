import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getDeadlineStatus,
  getDeadlineStatusLabel,
  opportunityPaths,
} from '../../utils/opportunity.utils.js';

// ────────────────────────────────────────────────────────────────────────────
// Thematic SVG Icons
// ────────────────────────────────────────────────────────────────────────────

const AppleLogoIcon = () => (
  <svg
    viewBox="0 0 170 170"
    width="20"
    height="20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.67-7.81-11.96-14.3-5.74-8.71-10.28-18.77-13.62-30.17-3.34-11.4-5.01-22.39-5.01-32.97 0-14.35 3.73-26.24 11.19-35.68 7.46-9.44 16.73-14.28 27.81-14.52 4.12 0 8.92 1.13 14.41 3.4 5.48 2.27 9.17 3.48 11.05 3.63 1.63-.26 5.43-1.52 11.4-3.78 5.97-2.27 10.63-3.29 13.98-3.07 10.42.54 18.96 4.41 25.62 11.61-9.23 5.54-13.73 13.36-13.5 23.46.22 8.35 3.33 15.34 9.33 20.97 6 5.63 13.15 8.79 21.45 9.48-1.95 6.19-4.32 12.35-7.1 18.47zM119.22 31.86c0-7.39 2.66-14.39 7.98-21.01 5.32-6.62 11.91-10.85 19.78-12.7 1.08 7.39-1.31 14.55-7.16 21.48-5.85 6.94-12.73 11.01-20.6 12.23z" />
  </svg>
);

const LightningBoltIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
  </svg>
);

const LocationPinIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="12"
    height="12"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);

const LinkIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1 1" />
    <path d="M14 11a5 5 0 0 0-7.07 0l-2 2a5 5 0 0 0 7.07 7.07l1-1" />
  </svg>
);

const MailIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const CalendarIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3 10h18" />
  </svg>
);

const PencilIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

const TrashIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

// ────────────────────────────────────────────────────────────────────────────
// Deterministic Theme & Backdrop Detector
// ────────────────────────────────────────────────────────────────────────────

const getCompanyTheme = (companyName) => {
  const name = String(companyName || '').toLowerCase().trim();

  if (name.includes('apple')) {
    return {
      type: 'apple',
      backdrop: '/backdrops/card_bg_apple.jpg',
      hasCustomLogo: true,
      logoType: 'apple',
      cardClass: 'opp-theme--apple',
    };
  }

  if (name.includes('flash') || name.includes('lightning') || name.includes('bolt')) {
    return {
      type: 'flash',
      backdrop: '/backdrops/card_bg_flash.jpg',
      hasCustomLogo: true,
      logoType: 'flash',
      cardClass: 'opp-theme--flash',
    };
  }

  if (
    name.includes('adsnex') ||
    name.includes('ai') ||
    name.includes('flow') ||
    name.includes('wave') ||
    name.includes('neuro') ||
    name.includes('data') ||
    name.includes('tech')
  ) {
    return {
      type: 'waves',
      backdrop: '/backdrops/card_bg_waves.jpg',
      hasCustomLogo: false,
      cardClass: 'opp-theme--violet',
    };
  }

  // Deterministic fallback among backdrops based on name hash
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const themes = [
    { type: 'apple', backdrop: '/backdrops/card_bg_apple.jpg', cardClass: 'opp-theme--amber', hasCustomLogo: false },
    { type: 'waves', backdrop: '/backdrops/card_bg_waves.jpg', cardClass: 'opp-theme--violet', hasCustomLogo: false },
    { type: 'flash', backdrop: '/backdrops/card_bg_flash.jpg', cardClass: 'opp-theme--noir', hasCustomLogo: false },
  ];
  return themes[Math.abs(hash) % themes.length];
};

/**
 * Deterministic monogram generator: produces up to 2 clean uppercase characters.
 */
const getCompanyMonogram = (name) => {
  if (!name || typeof name !== 'string') return 'CO';
  const clean = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'CO';
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
};

/**
 * Deterministic squircle pastel tint for monograms.
 */
const getAvatarColorClass = (name) => {
  if (!name || typeof name !== 'string') return 'opp-card__avatar--tint-1';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const index = (Math.abs(hash) % 6) + 1;
  return `opp-card__avatar--tint-${index}`;
};

/**
 * Formats deadline into friendly date with countdown context if closing soon.
 */
const getDeadlineInfo = (deadline, status) => {
  if (!deadline) {
    return {
      text: 'No deadline',
      isUrgent: false,
      rawCountdown: null,
    };
  }
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) {
    return {
      text: 'No deadline',
      isUrgent: false,
      rawCountdown: null,
    };
  }

  const formattedDate = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (status === 'closed') {
    return {
      text: `Closed ${formattedDate}`,
      isUrgent: false,
      rawCountdown: 'Closed',
    };
  }

  if (status === 'closingSoon') {
    const diffDays = Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    const countdown = diffDays <= 0 ? 'Due today' : diffDays === 1 ? '1d left' : `${diffDays}d left`;
    return {
      text: `${formattedDate} · ${countdown}`,
      isUrgent: true,
      rawCountdown: countdown,
    };
  }

  return {
    text: formattedDate,
    isUrgent: false,
    rawCountdown: null,
  };
};

/**
 * Strips raw markdown asterisks/bullets for clean preview display.
 */
const cleanDescription = (text) => {
  if (!text) return '';
  return text
    .replace(/^[-•*\s]+/, '')
    .replace(/[*_#`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

// ────────────────────────────────────────────────────────────────────────────
// Main Cinematic OpportunityCard Component
// ────────────────────────────────────────────────────────────────────────────

const OpportunityCard = ({
  opportunity,
  groupId,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
}) => {
  const navigate = useNavigate();

  const status = getDeadlineStatus(opportunity.deadline);
  const statusLabel = getDeadlineStatusLabel(status);
  const theme = getCompanyTheme(opportunity.company);
  const monogram = getCompanyMonogram(opportunity.company);
  const avatarTintClass = getAvatarColorClass(opportunity.company);
  const deadlineInfo = getDeadlineInfo(opportunity.deadline, status);
  const cleanedDesc = cleanDescription(opportunity.description);

  const openDetails = () => {
    navigate(opportunityPaths.detail(groupId, opportunity.id));
  };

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

  const creatorName = opportunity.creator?.name?.trim() || '';
  const creatorInitial = creatorName ? creatorName[0].toUpperCase() : 'U';
  const isLink = opportunity.applicationType === 'LINK';
  const locationText = opportunity.location?.trim() || 'Pune';

  return (
    <article
      className={`opportunity-card ${theme.cardClass} opportunity-card--status-${status}`}
      onClick={openDetails}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`View opportunity: ${opportunity.role} at ${opportunity.company}`}
    >
      {/* ── Cinematic Atmospheric Backdrop (fades smoothly to left) ──────── */}
      {theme.backdrop && (
        <div
          className="opportunity-card__backdrop"
          style={{ backgroundImage: `url(${theme.backdrop})` }}
          aria-hidden="true"
        />
      )}

      {/* ── Card Header: Avatar/Logo, Company, Location & Status Pill ───── */}
      <div className="opportunity-card__header">
        <div className="opportunity-card__company-group">
          {theme.hasCustomLogo && theme.logoType === 'apple' ? (
            <div className="opportunity-card__avatar opportunity-card__avatar--apple" aria-hidden="true">
              <AppleLogoIcon />
            </div>
          ) : theme.hasCustomLogo && theme.logoType === 'flash' ? (
            <div className="opportunity-card__avatar opportunity-card__avatar--flash" aria-hidden="true">
              <LightningBoltIcon />
            </div>
          ) : (
            <div className={`opportunity-card__avatar ${avatarTintClass}`} aria-hidden="true">
              {monogram}
            </div>
          )}

          <div className="opportunity-card__company-meta">
            <h3 className="opportunity-card__company" title={opportunity.company}>
              {opportunity.company}
            </h3>
            <span className="opportunity-card__location" title={locationText}>
              <LocationPinIcon />
              <span className="opportunity-card__location-text">{locationText}</span>
            </span>
          </div>
        </div>

        {/* Status Pill (Top Right) */}
        <div className="opportunity-card__status-wrap">
          <span
            className={`opportunity-card__status-pill status-pill--${status}`}
            title={`Application status: ${statusLabel}`}
          >
            <span className="opportunity-card__status-dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </span>
        </div>
      </div>

      {/* ── Main Body: Prominent Editorial Role Title ───────────────────── */}
      <div className="opportunity-card__body">
        <h4 className="opportunity-card__role" title={opportunity.role}>
          {opportunity.role}
        </h4>
      </div>

      {/* ── Structured Meta Strip: Application Method | Deadline ────────── */}
      <div className="opportunity-card__meta-bar">
        <span
          className={`opportunity-card__method-pill opportunity-card__method-pill--${
            isLink ? 'link' : 'email'
          }`}
          title={isLink ? 'External application link' : 'Direct recruiter email application'}
        >
          {isLink ? <LinkIcon /> : <MailIcon />}
          <span>{isLink ? 'Link Application' : 'Email Application'}</span>
        </span>

        <span className="opportunity-card__meta-divider" aria-hidden="true" />

        <span
          className={`opportunity-card__deadline-pill ${
            deadlineInfo.isUrgent ? 'opportunity-card__deadline-pill--urgent' : ''
          }`}
          title={`Application deadline: ${deadlineInfo.text}`}
        >
          <CalendarIcon />
          <span className="opportunity-card__deadline-text">{deadlineInfo.text}</span>
        </span>
      </div>

      {/* ── Description Preview Snippet ─────────────────────────────────── */}
      <div className="opportunity-card__description-box">
        {cleanedDesc ? (
          <p className="opportunity-card__description" title={cleanedDesc}>
            {cleanedDesc}
          </p>
        ) : (
          <p className="opportunity-card__description opportunity-card__description--empty">
            No additional notes provided
          </p>
        )}
      </div>

      {/* ── Footer: Creator attribution & Sleek Polish Actions ──────────── */}
      <div className="opportunity-card__footer">
        <div
          className="opportunity-card__creator-wrap"
          title={creatorName ? `Added by ${creatorName}` : 'Shared opportunity'}
        >
          <span className="opportunity-card__creator-avatar" aria-hidden="true">
            {creatorInitial}
          </span>
          <span className="opportunity-card__creator-name">
            <span className="opportunity-card__creator-label">Added by </span>
            <strong className="opportunity-card__creator-author">
              {creatorName || 'Cohort Peer'}
            </strong>
          </span>
        </div>

        <div className="opportunity-card__footer-actions">
          {canEdit || canDelete ? (
            <div
              className="opportunity-card__actions"
              onClick={(e) => e.stopPropagation()}
            >
              {canEdit && (
                <button
                  type="button"
                  className="opportunity-card__action-btn opportunity-card__action-btn--edit"
                  onClick={handleEdit}
                  title={`Edit ${opportunity.company} listing`}
                  aria-label={`Edit ${opportunity.company} listing`}
                >
                  <PencilIcon />
                  <span className="opportunity-card__action-text">Edit</span>
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  className="opportunity-card__action-btn opportunity-card__action-btn--delete"
                  onClick={handleDelete}
                  title={`Delete ${opportunity.company} listing`}
                  aria-label={`Delete ${opportunity.company} listing`}
                >
                  <TrashIcon />
                  <span className="opportunity-card__action-text">Delete</span>
                </button>
              )}
            </div>
          ) : (
            <span className="opportunity-card__view-hint" aria-hidden="true">
              <span>View</span>
              <span className="opportunity-card__view-arrow">&rarr;</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
};

export default OpportunityCard;
