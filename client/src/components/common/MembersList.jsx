import React from 'react';

const MembersList = ({ members, currentUserId, canRemove = false, onRemove, removingId = null }) => (
  <ul className="member-list">
    {members.map((member) => (
      <li className="member-row" key={member.id}>
        <div className="member-row__info">
          <span className="member-row__name">
            {member.name}
            {member.id === currentUserId && <span className="member-row__you"> (you)</span>}
          </span>
          <span className="member-row__email">{member.email}</span>
        </div>
        <span className={`role-chip role-chip--${member.role}`}>{member.role}</span>
        <span className="member-row__date">
          Joined {new Date(member.createdAt).toLocaleDateString()}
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
      </li>
    ))}
  </ul>
);

export default MembersList;
