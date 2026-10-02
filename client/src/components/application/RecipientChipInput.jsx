import React, { useState, useRef } from 'react';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cleanEmail = (email) => email.trim().toLowerCase();

const isValidEmail = (email) => {
  if (!email || /[\r\n]/.test(email)) return false;
  return EMAIL_REGEX.test(email);
};

export const RecipientChipInput = ({
  label,
  recipients = [],
  onChange,
  placeholder = 'Add recipient...',
  id,
  allRecipients = [],
  showCcToggle = false,
  showBccToggle = false,
  onToggleCc,
  onToggleBcc,
  onCloseField,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');
  const inputRef = useRef(null);

  const addEmails = (emailsToAdd) => {
    setInputError('');
    const newEmails = [];
    const existingSet = new Set(
      allRecipients.map((e) => cleanEmail(e))
    );

    for (let raw of emailsToAdd) {
      const email = cleanEmail(raw);
      if (!email) continue;

      if (!isValidEmail(email)) {
        setInputError(`"${raw.slice(0, 32)}" is not a valid email address.`);
        continue;
      }

      if (existingSet.has(email) || recipients.some((r) => cleanEmail(r) === email)) {
        setInputError(`"${email}" is already added.`);
        continue;
      }

      newEmails.push(email);
      existingSet.add(email);
    }

    if (newEmails.length > 0) {
      onChange([...recipients, ...newEmails]);
      setInputValue('');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
      if (inputValue.trim()) {
        e.preventDefault();
        addEmails([inputValue]);
      }
    } else if (e.key === 'Backspace' && !inputValue && recipients.length > 0) {
      // Remove the last chip on Backspace when input is empty
      e.preventDefault();
      const updated = [...recipients];
      updated.pop();
      onChange(updated);
      setInputError('');
    }
  };

  const handleBlur = () => {
    if (inputValue.trim()) {
      addEmails([inputValue]);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    if (!pastedText) return;

    // Split on commas, spaces, semicolons, or newlines
    const rawTokens = pastedText
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    if (rawTokens.length > 0) {
      addEmails(rawTokens);
    }
  };

  const removeRecipient = (indexToRemove) => {
    const updated = recipients.filter((_, idx) => idx !== indexToRemove);
    onChange(updated);
    setInputError('');
  };

  const focusInput = () => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div className="gmail-recipient-row" onClick={focusInput}>
      <span className="gmail-recipient-label">{label}</span>

      <div className="gmail-recipient-chips-container">
        {recipients.map((email, idx) => (
          <span key={`${email}-${idx}`} className="gmail-recipient-chip">
            <span className="gmail-recipient-chip__text" title={email}>
              {email}
            </span>
            <button
              type="button"
              className="gmail-recipient-chip__remove"
              onClick={(e) => {
                e.stopPropagation();
                removeRecipient(idx);
              }}
              title={`Remove ${email}`}
              aria-label={`Remove ${email}`}
            >
              ×
            </button>
          </span>
        ))}

        <input
          ref={inputRef}
          id={id}
          type="email"
          className={`gmail-recipient-input ${recipients.length > 0 ? 'gmail-recipient-input--has-chips' : ''}`}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (inputError) setInputError('');
          }}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onPaste={handlePaste}
          placeholder={recipients.length === 0 ? placeholder : ''}
          aria-label={label}
        />
      </div>

      <div className="gmail-recipient-actions" onClick={(e) => e.stopPropagation()}>
        {showCcToggle && (
          <button
            type="button"
            className="gmail-recipient-toggle-btn"
            onClick={onToggleCc}
            title="Add Cc recipients"
          >
            Cc
          </button>
        )}
        {showBccToggle && (
          <button
            type="button"
            className="gmail-recipient-toggle-btn"
            onClick={onToggleBcc}
            title="Add Bcc recipients"
          >
            Bcc
          </button>
        )}
        {onCloseField && recipients.length === 0 && (
          <button
            type="button"
            className="gmail-recipient-close-field-btn"
            onClick={onCloseField}
            title={`Hide ${label} field`}
            aria-label={`Hide ${label} field`}
          >
            ×
          </button>
        )}
      </div>

      {inputError && (
        <div className="gmail-recipient-inline-error" role="alert">
          {inputError}
        </div>
      )}
    </div>
  );
};

export default RecipientChipInput;
