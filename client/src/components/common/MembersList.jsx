import React from 'react';

const formatJoinedDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString();
};

const initialsOf = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const letters = parts.length === 1 ? parts[0] : `${parts[0][0]}${parts[parts.length - 1][0]}`;
  return letters.slice(0, 2).toUpperCase();
};

const MembersList = ({ members, currentUserId, canRemove = false, onRemove, removingId = null }) => (
  <ul className="member-list">
    {members.map((member) => (
      <li className="member-row" key={member.id}>
        <span
          className={`member-row__avatar${member.role === 'owner' ? ' member-row__avatar--owner' : ''}`}
          aria-hidden="true"
        >
          {initialsOf(member.name)}
        </span>
        <div className="member-row__info">
          <div className="member-row__name-line">
            <span className="member-row__name">{member.name}</span>
            {member.id === currentUserId && <span className="member-row__you">(you)</span>}
          </div>
          <span className="member-row__email">{member.email}</span>
        </div>
        <div className="member-row__meta">
          <span className={`role-chip role-chip--${member.role}`}>{member.role}</span>
          <span className="member-row__date">
            Joined {formatJoinedDate(member.joinedAt)}
          </span>
          {canRemove && member.role !== 'owner' && member.id !== currentUserId && (
            <button
              type="button"
              className="btn-remove"
              disabled={removingId === member.id}
              onClick={() => onRemove(member.id)}
            >
              {removingId === member.id ? 'Removing...' : 'Remove'}
            </button>
          )}
        </div>
      </li>
    ))}
  </ul>
);

export default MembersList;
