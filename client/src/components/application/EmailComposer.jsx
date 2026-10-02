/**
 * EmailComposer – Professional Gmail-Inspired Email Composer
 *
 * Implements a floating compose window anchored at the bottom-right on desktop
 * (~600px width × ~620px height) and responsive full-screen on mobile.
 *
 * Features:
 *   - Dark header with 'New Message', live accurate draft-saved indicator,
 *     minimize, expand/restore, and close controls.
 *   - Resizing preserves editor state, cursor, recipient chips, and attachments.
 *   - Clear applicant and authorized From Gmail identity bar with delegation notice.
 *   - Editable To, Cc, and Bcc recipient chips with validation, duplicate detection,
 *     clear controls, and Bcc privacy.
 *   - Clean Subject field clearly separated from recipients and editor.
 *   - Tiptap rich-text editor with fixed top toolbar, Lucide SVG icons, safe links,
 *     list formatting, text alignment, and in-editor character counter.
 *   - Bottom attachment toolbar for resumes and multiple local files:
 *     - Default resume selected initially; can be switched or detached.
 *     - Staged local attachments uploaded securely to Cloudinary.
 *     - Compact attachment chips with file icons, filename truncation, sizes, and remove actions.
 *   - Server-persisted ApplyTogether drafts with debounced auto-save:
 *     - Accurately reports: Unsaved changes, Saving..., Saved, Save failed.
 *     - Manual Save Draft and Discard controls with confirmation prompt.
 *     - Escape key and window close ask before discarding unsaved content.
 *   - Two-step flow: Compose → Preview & Confirm → Send → Result.
 *   - Keyboard shortcut (Ctrl+Enter / Cmd+Enter) for send/preview with duplicate protection.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { emailApplicationService } from '../../services/emailApplication.service.js';
import { getApiErrorMessage } from '../../utils/apiError.js';
import EmailSendResult from './EmailSendResult.jsx';
import RecipientChipInput from './RecipientChipInput.jsx';
import RichTextEditor from './RichTextEditor.jsx';

const STEPS = {
  COMPOSE: 'COMPOSE',
  PREVIEW: 'PREVIEW',
  SENDING: 'SENDING',
  RESULT: 'RESULT',
};

const WINDOW_STATES = {
  NORMAL: 'NORMAL',
  MINIMIZED: 'MINIMIZED',
  MAXIMIZED: 'MAXIMIZED',
};

const DRAFT_STATUS = {
  IDLE: 'IDLE',
  UNSAVED: 'UNSAVED',
  SAVING: 'SAVING',
  SAVED: 'SAVED',
  FAILED: 'FAILED',
};

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const DISALLOWED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'sh', 'js', 'mjs', 'vbs', 'html', 'htm', 'svg', 'php', 'jar', 'com', 'scr', 'msi', 'dll', 'bin'
]);

const generateDefaultSubject = (role, company) =>
  `Application for ${role || 'Position'} at ${company || 'Company'}`;

const generateDefaultHtml = (applicantName, role, company) =>
  `<p>Dear Hiring Team,</p><p>I am writing to express my interest in the ${role || 'Position'} role at ${company || 'your organization'}. Please find my application documents attached for your consideration.</p><p>I look forward to the opportunity to discuss how I can contribute to your team.</p><p>Best regards,<br>${applicantName || 'Applicant'}</p>`;

const generateDefaultPlainText = (applicantName, role, company) =>
  `Dear Hiring Team,\n\nI am writing to express my interest in the ${role || 'Position'} role at ${company || 'your organization'}. Please find my application documents attached for your consideration.\n\nI look forward to the opportunity to discuss how I can contribute to your team.\n\nBest regards,\n${applicantName || 'Applicant'}`;

export const EmailComposer = ({
  groupId,
  opportunityId,
  opportunity,
  onClose,
  onStatusChange,
}) => {
  const { user } = useAuth();
  const { members } = useGroup();
  const membersRef = useRef(members);
  membersRef.current = members;

  const [windowState, setWindowState] = useState(WINDOW_STATES.NORMAL);
  const [step, setStep] = useState(STEPS.COMPOSE);
  const [error, setError] = useState('');
  const [sendingError, setSendingError] = useState('');

  // Applicant & Options
  const [selectedApplicantId, setSelectedApplicantId] = useState(user?.id || '');
  const [emailOptions, setEmailOptions] = useState(null);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState('');

  // Connection & Resume Fields
  const [selectedConnectionId, setSelectedConnectionId] = useState('');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [isResumeAttached, setIsResumeAttached] = useState(true);

  // Recipients
  const [toRecipients, setToRecipients] = useState(
    opportunity?.recruiterEmail ? [opportunity.recruiterEmail] : []
  );
  const [ccRecipients, setCcRecipients] = useState([]);
  const [bccRecipients, setBccRecipients] = useState([]);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);

  // Subject & Body
  const [subject, setSubject] = useState('');
  const [messageHtml, setMessageHtml] = useState('');
  const [messageText, setMessageText] = useState('');

  // Local Attachments
  const [stagedAttachments, setStagedAttachments] = useState([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const fileInputRef = useRef(null);

  // Open Tracking (Phase 9)
  const [trackingEnabled, setTrackingEnabled] = useState(false);

  // Draft Auto-save state
  const [draftStatus, setDraftStatus] = useState(DRAFT_STATUS.IDLE);
  const [isDraftLoaded, setIsDraftLoaded] = useState(false);
  const isDirtyRef = useRef(false);
  const autoSaveTimerRef = useRef(null);

  // Result & Send Lock
  const [sendResult, setSendResult] = useState(null);
  const [sendLocked, setSendLocked] = useState(false);

  // Discard confirmation dialog state
  const [discardDialog, setDiscardDialog] = useState({ open: false, action: null, isDraftSaved: false });

  // Mobile responsive & collapsible controls
  const [isSenderExpanded, setIsSenderExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [attachmentsCollapsed, setAttachmentsCollapsed] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 640
  );

  useEffect(() => {
    const updateViewport = () => {
      const mobile = window.innerWidth <= 640;
      setIsMobile(mobile);
      if (mobile && window.visualViewport) {
        setViewportHeight(window.visualViewport.height);
      } else {
        setViewportHeight(null);
      }
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateViewport);
      window.visualViewport.addEventListener('scroll', updateViewport);
    }

    return () => {
      window.removeEventListener('resize', updateViewport);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateViewport);
        window.visualViewport.removeEventListener('scroll', updateViewport);
      }
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeMenu = () => setMobileMenuOpen(false);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [mobileMenuOpen]);

  // ──────────────────────────────────────────────────────────────────────────
  // Load email options & restore server-persisted draft
  // ──────────────────────────────────────────────────────────────────────────

  const fetchEmailOptions = useCallback(
    async (applicantId) => {
      if (!applicantId || !groupId || !opportunityId) return;
      setOptionsLoading(true);
      setOptionsError('');
      try {
        const res = await emailApplicationService.getEmailOptions(
          groupId,
          opportunityId,
          applicantId
        );
        const opts = res.data;
        setEmailOptions(opts);
        return opts;
      } catch (err) {
        setOptionsError(getApiErrorMessage(err, 'Unable to load email options.'));
        return null;
      } finally {
        setOptionsLoading(false);
      }
    },
    [groupId, opportunityId]
  );

  // Rewrite auto-generated draft bodies so the signature matches the selected
  // applicant (e.g. group member switched from the current user to a peer).
  // Custom, user-edited bodies are left untouched.
  const healAutoGeneratedBody = (html, text, targetName, role, company) => {
    if (!targetName) return { html, text };

    const normalize = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const plainFromHtml = (markup) => {
      if (!markup) return '';
      const div = document.createElement('div');
      div.innerHTML = String(markup)
        .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, ' ')
        .replace(/<br\s*\/?>/gi, ' ');
      return div.textContent || '';
    };

    // TipTap rewrites markup on load (<strong>, <br />, styles), so compare
    // whitespace-normalized plain text instead of raw HTML strings.
    const plain = normalize(plainFromHtml(html) || text);
    if (!plain) return { html, text };

    const names = [
      user?.name,
      emailOptions?.applicant?.name,
      targetName,
      ...membersRef.current.map((m) => m?.name),
    ].filter((n, i, arr) => Boolean(n) && arr.indexOf(n) === i);

    const isAutoGenerated = names.some(
      (n) => plain === normalize(generateDefaultPlainText(n, role, company))
    );
    if (!isAutoGenerated) return { html, text };

    return {
      html: generateDefaultHtml(targetName, role, company),
      text: generateDefaultPlainText(targetName, role, company),
    };
  };

  // Initialize draft and options on mount
  useEffect(() => {
    let isCancelled = false;

    const initializeComposer = async () => {
      setOptionsLoading(true);
      try {
        // 1. Try to load existing server draft
        const draftRes = await emailApplicationService.getDraft(groupId, opportunityId);
        const savedDraft = draftRes?.data?.draft;

        if (savedDraft && !isCancelled) {
          const targetApplicantId = savedDraft.applicantId || user?.id;
          setSelectedApplicantId(targetApplicantId);

          const opts = await fetchEmailOptions(targetApplicantId);

          if (savedDraft.gmailConnectionId) {
            setSelectedConnectionId(savedDraft.gmailConnectionId);
          } else {
            const defConn = opts?.connections?.find((c) => c.isDefault) || opts?.connections?.[0];
            if (defConn) setSelectedConnectionId(defConn.id);
          }

          if (savedDraft.resumeId) {
            setSelectedResumeId(savedDraft.resumeId);
            setIsResumeAttached(true);
          } else if (savedDraft.resumeId === null && savedDraft.subject) {
            setIsResumeAttached(false);
            setSelectedResumeId('');
          } else {
            const defResume = opts?.resumes?.find((r) => r.isDefault) || opts?.resumes?.[0];
            if (defResume) {
              setSelectedResumeId(defResume.id);
              setIsResumeAttached(true);
            }
          }

          if (Array.isArray(savedDraft.to) && savedDraft.to.length > 0) {
            setToRecipients(savedDraft.to);
          } else if (opts?.recruiterEmail) {
            setToRecipients([opts.recruiterEmail]);
          }

          if (Array.isArray(savedDraft.cc) && savedDraft.cc.length > 0) {
            setCcRecipients(savedDraft.cc);
            setShowCc(true);
          }

          if (Array.isArray(savedDraft.bcc) && savedDraft.bcc.length > 0) {
            setBccRecipients(savedDraft.bcc);
            setShowBcc(true);
          }

          setSubject(savedDraft.subject || '');
          const healedSaved = healAutoGeneratedBody(
            savedDraft.bodyHtml || '',
            savedDraft.bodyText || '',
            opts?.applicant?.name,
            opts?.role || opportunity?.role,
            opts?.company || opportunity?.company
          );
          setMessageHtml(healedSaved.html);
          setMessageText(healedSaved.text);
          setStagedAttachments(savedDraft.attachments || []);
          if (typeof savedDraft.trackingEnabled === 'boolean') {
            setTrackingEnabled(savedDraft.trackingEnabled);
          }
          setDraftStatus(DRAFT_STATUS.SAVED);
          setIsDraftLoaded(true);
          return;
        }

        // 2. No saved draft — initialize defaults
        const targetApplicantId = user?.id || '';
        setSelectedApplicantId(targetApplicantId);
        const opts = await fetchEmailOptions(targetApplicantId);

        if (opts && !isCancelled) {
          const defaultConn = opts.connections?.find((c) => c.isDefault) || opts.connections?.[0];
          if (defaultConn) setSelectedConnectionId(defaultConn.id);

          const defaultResume = opts.resumes?.find((r) => r.isDefault) || opts.resumes?.[0];
          if (defaultResume) {
            setSelectedResumeId(defaultResume.id);
            setIsResumeAttached(true);
          }

          const recEmail = opts.recruiterEmail || opportunity?.recruiterEmail || '';
          if (recEmail) setToRecipients([recEmail]);

          const defSub = generateDefaultSubject(
            opts.role || opportunity?.role,
            opts.company || opportunity?.company
          );
          const defHtml = generateDefaultHtml(
            opts.applicant?.name,
            opts.role || opportunity?.role,
            opts.company || opportunity?.company
          );
          const defText = generateDefaultPlainText(
            opts.applicant?.name,
            opts.role || opportunity?.role,
            opts.company || opportunity?.company
          );

          setSubject(defSub);
          setMessageHtml(defHtml);
          setMessageText(defText);
          setDraftStatus(DRAFT_STATUS.SAVED);
        }
      } catch {
        // Fallback
      } finally {
        if (!isCancelled) {
          setIsDraftLoaded(true);
          setOptionsLoading(false);
        }
      }
    };

    initializeComposer();

    return () => {
      isCancelled = true;
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [groupId, opportunityId, opportunity, user?.id, fetchEmailOptions]);

  // When applicant selector changes
  const handleApplicantChange = async (newApplicantId) => {
    setSelectedApplicantId(newApplicantId);
    isDirtyRef.current = true;
    setDraftStatus(DRAFT_STATUS.UNSAVED);
    const opts = await fetchEmailOptions(newApplicantId);
    if (opts) {
      const defaultConn = opts.connections?.find((c) => c.isDefault) || opts.connections?.[0];
      setSelectedConnectionId(defaultConn ? defaultConn.id : '');

      const defaultResume = opts.resumes?.find((r) => r.isDefault) || opts.resumes?.[0];
      if (defaultResume) {
        setSelectedResumeId(defaultResume.id);
        setIsResumeAttached(true);
      } else {
        setSelectedResumeId('');
        setIsResumeAttached(false);
      }

      const healed = healAutoGeneratedBody(
        messageHtml,
        messageText,
        opts.applicant?.name,
        opts.role || opportunity?.role,
        opts.company || opportunity?.company
      );
      setMessageHtml(healed.html);
      setMessageText(healed.text);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Save Draft with Debounce & Accurate Status Reporting
  // ──────────────────────────────────────────────────────────────────────────

  const performSaveDraft = useCallback(
    async (isManual = false) => {
      if (!groupId || !opportunityId || step === STEPS.RESULT || step === STEPS.SENDING) return;

      setDraftStatus(DRAFT_STATUS.SAVING);
      try {
        await emailApplicationService.saveDraft(groupId, opportunityId, {
          applicantId: selectedApplicantId,
          gmailConnectionId: selectedConnectionId || null,
          resumeId: isResumeAttached && selectedResumeId ? selectedResumeId : null,
          to: toRecipients,
          cc: ccRecipients,
          bcc: bccRecipients,
          subject: subject.trim(),
          bodyHtml: messageHtml,
          bodyText: messageText,
          trackingEnabled: Boolean(trackingEnabled),
        });

        setDraftStatus(DRAFT_STATUS.SAVED);
        isDirtyRef.current = false;
      } catch {
        setDraftStatus(DRAFT_STATUS.FAILED);
      }
    },
    [
      groupId,
      opportunityId,
      step,
      selectedApplicantId,
      selectedConnectionId,
      selectedResumeId,
      isResumeAttached,
      toRecipients,
      ccRecipients,
      bccRecipients,
      subject,
      messageHtml,
      messageText,
      trackingEnabled,
    ]
  );

  // Trigger debounced auto-save on field changes
  useEffect(() => {
    if (!isDraftLoaded || step === STEPS.RESULT || step === STEPS.SENDING) return;

    isDirtyRef.current = true;
    setDraftStatus(DRAFT_STATUS.UNSAVED);

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      performSaveDraft(false);
    }, 1500);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [
    isDraftLoaded,
    step,
    toRecipients,
    ccRecipients,
    bccRecipients,
    subject,
    messageHtml,
    messageText,
    selectedConnectionId,
    selectedResumeId,
    isResumeAttached,
    trackingEnabled,
    performSaveDraft,
  ]);

  // ──────────────────────────────────────────────────────────────────────────
  // Local File Attachments Handling
  // ──────────────────────────────────────────────────────────────────────────

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setAttachmentError('');
    setUploadingAttachment(true);
    setDraftStatus(DRAFT_STATUS.SAVING);

    try {
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        if (DISALLOWED_EXTENSIONS.has(ext)) {
          throw new Error(`"${file.name}": Files with .${ext} extension are not allowed for security reasons.`);
        }
        if (file.size > 4 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 4 MB limit.`);
        }

        const currentBytes =
          stagedAttachments.reduce((sum, a) => sum + a.bytes, 0) +
          (isResumeAttached && selectedResume ? selectedResume.bytes : 0);
        if (currentBytes + file.size > 20 * 1024 * 1024) {
          throw new Error('Total attachments size exceeds the 20 MB message limit.');
        }

        const res = await emailApplicationService.uploadDraftAttachment(
          groupId,
          opportunityId,
          file
        );
        const uploaded = res.data?.attachment;
        if (uploaded) {
          setStagedAttachments((prev) => [...prev, uploaded]);
        }
      }
      setDraftStatus(DRAFT_STATUS.SAVED);
      isDirtyRef.current = true;
    } catch (err) {
      setAttachmentError(err.message || 'Failed to upload attachment.');
      setDraftStatus(DRAFT_STATUS.FAILED);
    } finally {
      setUploadingAttachment(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = async (publicId) => {
    try {
      await emailApplicationService.deleteDraftAttachment(groupId, opportunityId, publicId);
      setStagedAttachments((prev) => prev.filter((a) => a.publicId !== publicId));
      setDraftStatus(DRAFT_STATUS.SAVED);
    } catch {
      setStagedAttachments((prev) => prev.filter((a) => a.publicId !== publicId));
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Derived state & validations
  // ──────────────────────────────────────────────────────────────────────────

  const isSelf = String(selectedApplicantId) === String(user?.id);
  const selectedConnection = emailOptions?.connections?.find(
    (c) => c.id === selectedConnectionId
  );
  const selectedResume = emailOptions?.resumes?.find((r) => r.id === selectedResumeId);
  const applicantName = emailOptions?.applicant?.name || 'Applicant';

  const allRecipients = useMemo(
    () => [...toRecipients, ...ccRecipients, ...bccRecipients],
    [toRecipients, ccRecipients, bccRecipients]
  );

  const totalAttachmentBytes = useMemo(() => {
    let bytes = stagedAttachments.reduce((sum, a) => sum + (a.bytes || 0), 0);
    if (isResumeAttached && selectedResume?.bytes) {
      bytes += selectedResume.bytes;
    }
    return bytes;
  }, [stagedAttachments, isResumeAttached, selectedResume]);

  const totalAttachmentCount = useMemo(() => {
    return (isResumeAttached && selectedResume ? 1 : 0) + stagedAttachments.length;
  }, [isResumeAttached, selectedResume, stagedAttachments]);

  const isFormValid = useMemo(() => {
    if (!selectedConnectionId) return false;
    if (toRecipients.length === 0) return false;
    if (!subject.trim()) return false;
    if (!messageText.trim() && !messageHtml.trim()) return false;
    if (messageText.length > 10000) return false;
    if (totalAttachmentBytes > 20 * 1024 * 1024) return false;
    return true;
  }, [
    selectedConnectionId,
    toRecipients,
    subject,
    messageText,
    messageHtml,
    totalAttachmentBytes,
  ]);

  // ──────────────────────────────────────────────────────────────────────────
  // Window & Dialog controls
  // ──────────────────────────────────────────────────────────────────────────

  const handleClose = () => {
    if (step === STEPS.RESULT) {
      if (onClose) onClose();
      return;
    }
    if (isDirtyRef.current || draftStatus === DRAFT_STATUS.UNSAVED || stagedAttachments.length > 0) {
      setDiscardDialog({
        open: true,
        action: 'close',
        isDraftSaved: draftStatus === DRAFT_STATUS.SAVED,
      });
      return;
    }
    if (onClose) onClose();
  };

  const handleDiscard = () => {
    setDiscardDialog({ open: true, action: 'discard', isDraftSaved: false });
  };

  const confirmDiscard = async () => {
    setDiscardDialog({ open: false, action: null, isDraftSaved: false });
    try {
      await emailApplicationService.deleteDraft(groupId, opportunityId);
    } catch {
      // Ignored
    }
    if (onClose) onClose();
  };

  const cancelDiscard = () => {
    setDiscardDialog({ open: false, action: null, isDraftSaved: false });
  };

  const handleToggleMinimize = (e) => {
    e.stopPropagation();
    setWindowState((prev) =>
      prev === WINDOW_STATES.MINIMIZED ? WINDOW_STATES.NORMAL : WINDOW_STATES.MINIMIZED
    );
  };

  const handleToggleMaximize = (e) => {
    e.stopPropagation();
    setWindowState((prev) =>
      prev === WINDOW_STATES.MAXIMIZED ? WINDOW_STATES.NORMAL : WINDOW_STATES.MAXIMIZED
    );
  };

  const handleHeaderClick = () => {
    if (windowState === WINDOW_STATES.MINIMIZED) {
      setWindowState(WINDOW_STATES.NORMAL);
    }
  };

  const handlePreview = () => {
    setError('');
    if (!isFormValid) {
      setError('Please provide at least one recipient, a subject, and message content.');
      return;
    }
    setStep(STEPS.PREVIEW);
  };

  const handleBackToCompose = () => {
    setStep(STEPS.COMPOSE);
    setSendingError('');
  };

  // Send action
  const handleSend = async () => {
    if (sendLocked) return;
    setSendLocked(true);
    setSendingError('');
    setStep(STEPS.SENDING);

    try {
      const result = await emailApplicationService.send(groupId, opportunityId, {
        applicantId: selectedApplicantId,
        gmailConnectionId: selectedConnectionId,
        resumeId: isResumeAttached && selectedResumeId ? selectedResumeId : null,
        recipientEmail: toRecipients[0] || '',
        to: toRecipients,
        cc: ccRecipients,
        bcc: bccRecipients,
        subject: subject.trim(),
        text: messageText,
        html: messageHtml,
        stagedAttachmentIds: stagedAttachments.map((a) => a.publicId),
        trackingEnabled: Boolean(trackingEnabled),
      });

      setSendResult(result);
      setStep(STEPS.RESULT);
      if (onStatusChange) onStatusChange();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to send the application email.');
      if (err.response?.status === 504) {
        setSendResult({
          message: msg,
          data: {
            submission: {
              status: 'UNKNOWN',
              recipientEmail: toRecipients.join(', '),
              subject: subject.trim(),
              senderEmail: selectedConnection?.email,
              resumeFilename: isResumeAttached ? selectedResume?.originalFilename : null,
            },
          },
        });
        setStep(STEPS.RESULT);
        if (onStatusChange) onStatusChange();
      } else {
        setSendingError(msg);
        setStep(STEPS.PREVIEW);
      }
    } finally {
      setSendLocked(false);
    }
  };

  // Keyboard shortcut Ctrl+Enter or Cmd+Enter and Escape
  const handleComposerKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (step === STEPS.COMPOSE && isFormValid) {
        handlePreview();
      } else if (step === STEPS.PREVIEW && !sendLocked) {
        handleSend();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (discardDialog.open) {
        cancelDiscard();
      } else if (windowState !== WINDOW_STATES.MINIMIZED) {
        handleClose();
      }
    }
  };

  const handleReset = () => {
    setStep(STEPS.COMPOSE);
    setSendResult(null);
    setSendingError('');
    setError('');
    setSendLocked(false);
  };

  const isMinimized = windowState === WINDOW_STATES.MINIMIZED;
  const isMaximized = windowState === WINDOW_STATES.MAXIMIZED;

  const windowClasses = [
    'gmail-floating-window',
    isMinimized && 'gmail-floating-window--minimized',
    isMaximized && 'gmail-floating-window--maximized',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={windowClasses}
      role="region"
      aria-label="Email application compose window"
      style={isMobile && viewportHeight && !isMinimized ? { height: `${viewportHeight}px`, maxHeight: `${viewportHeight}px` } : undefined}
      onClick={isMinimized ? handleHeaderClick : undefined}
      onKeyDown={handleComposerKeyDown}
    >
      {/* ── Discard Confirmation Dialog ── */}
      {discardDialog.open && (
        <div className="composer-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="discard-dialog-title">
          <div className="composer-dialog">
            <h3 className="composer-dialog__title" id="discard-dialog-title">
              {discardDialog.action === 'discard' ? 'Discard draft?' : 'Close composer?'}
            </h3>
            <p className="composer-dialog__body">
              {discardDialog.action === 'discard'
                ? 'This draft and any staged attachments will be permanently deleted. This cannot be undone.'
                : discardDialog.isDraftSaved
                ? 'Your draft has been saved. You can reopen it next time.'
                : 'You have unsaved changes. Close anyway? Your draft will not be saved.'}
            </p>
            <div className="composer-dialog__actions">
              <button
                type="button"
                className="gmail-action-secondary-btn"
                onClick={cancelDiscard}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className="gmail-send-btn"
                style={{ background: 'var(--danger)' }}
                onClick={discardDialog.action === 'discard' ? confirmDiscard : () => { cancelDiscard(); if (onClose) onClose(); }}
              >
                {discardDialog.action === 'discard' ? 'Delete Draft' : 'Close Anyway'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── Dark Header with Window Controls ── */}
      <div className="gmail-header" onClick={handleHeaderClick}>
        <div className="gmail-header__title-group">
          <span className="gmail-header__title">
            {isMinimized && subject.trim() ? subject.trim() : 'New Message'}
          </span>
          {!isMinimized && !isSelf && (
            <span
              className="gmail-header__badge gmail-header__badge--delegated"
              title={`On behalf of ${applicantName}`}
            >
              <span className="gmail-header__badge-icon" aria-hidden="true">👥</span>
              <span className="gmail-header__badge-text--desktop">on behalf of {applicantName}</span>
              <span className="gmail-header__badge-text--mobile">{applicantName.split(' ')[0]}</span>
            </span>
          )}
          {!isMinimized && step === STEPS.PREVIEW && (
            <span className="gmail-header__badge gmail-header__badge--preview">Review</span>
          )}
          {!isMinimized && step === STEPS.SENDING && (
            <span className="gmail-header__badge gmail-header__badge--sending">Sending...</span>
          )}
        </div>

        <div className="gmail-header__controls">
          {/* Accurate Draft Auto-save status in header */}
          {!isMinimized && step === STEPS.COMPOSE && (
            <span
              className={`gmail-header-draft-status gmail-header-draft-status--${draftStatus.toLowerCase()}`}
              title="Draft status"
            >
              {draftStatus === DRAFT_STATUS.UNSAVED && 'Unsaved'}
              {draftStatus === DRAFT_STATUS.SAVING && 'Saving...'}
              {draftStatus === DRAFT_STATUS.SAVED && 'Saved'}
              {draftStatus === DRAFT_STATUS.FAILED && 'Save failed'}
            </span>
          )}

          {/* Mobile Overflow Menu */}
          {!isMinimized && step === STEPS.COMPOSE && (
            <div className="gmail-header-overflow-wrap">
              <button
                type="button"
                className="gmail-header__btn gmail-header__btn--overflow"
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileMenuOpen((prev) => !prev);
                }}
                aria-label="More options"
                title="More options"
                aria-expanded={mobileMenuOpen}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="12" cy="5" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="12" cy="19" r="2" />
                </svg>
              </button>

              {mobileMenuOpen && (
                <div className="gmail-header-menu-dropdown" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="gmail-header-menu-item"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setIsSenderExpanded((prev) => !prev);
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    <span>{isSenderExpanded ? 'Hide Sender Details' : 'Sender Details'}</span>
                  </button>
                  <button
                    type="button"
                    className="gmail-header-menu-item gmail-header-menu-item--danger"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleDiscard();
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    <span>Discard Draft</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="gmail-header__btn gmail-header__btn--minimize"
            onClick={handleToggleMinimize}
            title={isMinimized ? 'Restore window' : 'Minimize'}
            aria-label={isMinimized ? 'Restore compose window' : 'Minimize compose window'}
          >
            {isMinimized ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="4 14 10 14 10 20" />
                <polyline points="20 10 14 10 14 4" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <line x1="10" y1="14" x2="3" y2="21" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            )}
          </button>

          {!isMinimized && (
            <button
              type="button"
              className="gmail-header__btn gmail-header__btn--maximize"
              onClick={handleToggleMaximize}
              title={isMaximized ? 'Restore size' : 'Expand window'}
              aria-label={isMaximized ? 'Restore compose window size' : 'Expand compose window'}
            >
              {isMaximized ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="4 14 10 14 10 20" />
                  <polyline points="20 10 14 10 14 4" />
                  <line x1="14" y1="10" x2="21" y2="3" />
                  <line x1="10" y1="14" x2="3" y2="21" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
              )}
            </button>
          )}

          <button
            type="button"
            className="gmail-header__btn gmail-header__btn--close"
            onClick={(e) => {
              e.stopPropagation();
              handleClose();
            }}
            title="Close (Esc)"
            aria-label="Close compose window"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* ── Body Content ── */}
      {!isMinimized && (
        <div className="gmail-body">
          {/* Loading Options Indicator */}
          {optionsLoading && (
            <div className="gmail-options-loading" role="status">
              <div className="loading-spinner loading-spinner-sm" />
              <span>Checking Gmail & resume permissions...</span>
            </div>
          )}

          {/* Error and Warning Banners */}
          {optionsError && (
            <div className="gmail-error-banner" role="alert">
              <span>{optionsError}</span>
              <button
                type="button"
                className="btn-ghost btn-xs"
                onClick={() => fetchEmailOptions(selectedApplicantId)}
              >
                Retry
              </button>
            </div>
          )}

          {!optionsLoading && emailOptions && emailOptions.connections?.length === 0 && (
            <div className="gmail-warning-banner" role="alert">
              {isSelf
                ? 'You have no connected Gmail account. Please connect one in Settings → Gmail.'
                : `${applicantName} has not granted permission to use their Gmail for this group. They can enable delegation in Settings → Gmail.`}
            </div>
          )}

          {error && <div className="gmail-error-banner" role="alert">{error}</div>}
          {sendingError && <div className="gmail-error-banner" role="alert">{sendingError}</div>}
          {attachmentError && <div className="gmail-error-banner" role="alert">{attachmentError}</div>}

          {/* ── STEP: RESULT ── */}
          {step === STEPS.RESULT && sendResult && (
            <div className="gmail-result-container">
              <EmailSendResult
                result={sendResult}
                applicantName={applicantName}
                submitterName={user?.name}
                senderEmail={selectedConnection?.email}
                resumeFilename={isResumeAttached ? selectedResume?.originalFilename : null}
                onNewApplication={handleReset}
                onClose={onClose}
              />
            </div>
          )}

          {/* ── STEP: SENDING ── */}
          {step === STEPS.SENDING && (
            <div className="gmail-sending-state" role="status">
              <div className="loading-spinner" />
              <h3>Sending application email...</h3>
              <p>Connecting to Gmail API and sending attachments. Please do not close.</p>
            </div>
          )}

          {/* ── STEP: PREVIEW ── */}
          {step === STEPS.PREVIEW && (
            <div className="gmail-preview-container">
              <div className="gmail-preview-header">
                <h4>Confirm Application Details</h4>
                <p>Please review before sending. Gmail will dispatch this email immediately.</p>
              </div>

              <div className="email-preview__grid">
                <div className="email-preview__row">
                  <span className="email-preview__label">Applicant</span>
                  <span className="email-preview__value">{applicantName}</span>
                </div>
                {!isSelf && (
                  <div className="email-preview__row">
                    <span className="email-preview__label">Submitted by</span>
                    <span className="email-preview__value">{user?.name} (you)</span>
                  </div>
                )}
                <div className="email-preview__row">
                  <span className="email-preview__label">From</span>
                  <span className="email-preview__value">
                    {selectedConnection?.email} {!isSelf && `(${applicantName}'s account via delegation)`}
                  </span>
                </div>
                <div className="email-preview__row">
                  <span className="email-preview__label">To</span>
                  <span className="email-preview__value">{toRecipients.join(', ')}</span>
                </div>
                {ccRecipients.length > 0 && (
                  <div className="email-preview__row">
                    <span className="email-preview__label">Cc</span>
                    <span className="email-preview__value">{ccRecipients.join(', ')}</span>
                  </div>
                )}
                {bccRecipients.length > 0 && (
                  <div className="email-preview__row">
                    <span className="email-preview__label">Bcc</span>
                    <span className="email-preview__value">
                      {bccRecipients.join(', ')}{' '}
                      <em style={{ fontSize: '0.75rem', opacity: 0.8 }}>(private to sender)</em>
                    </span>
                  </div>
                )}
                <div className="email-preview__row">
                  <span className="email-preview__label">Subject</span>
                  <span className="email-preview__value">{subject}</span>
                </div>
                <div className="email-preview__row email-preview__row--full">
                  <span className="email-preview__label">Message</span>
                  <div
                    className="email-preview__html-content"
                    dangerouslySetInnerHTML={{ __html: messageHtml || messageText }}
                  />
                </div>
                <div className="email-preview__row">
                  <span className="email-preview__label">Attachments ({formatBytes(totalAttachmentBytes)})</span>
                  <div className="email-preview__value">
                    {isResumeAttached && selectedResume && (
                      <div className="gmail-preview-attachment-item">
                        📄 {selectedResume.originalFilename} ({formatBytes(selectedResume.bytes)}) [Resume]
                      </div>
                    )}
                    {stagedAttachments.map((att) => (
                      <div key={att.publicId} className="gmail-preview-attachment-item">
                        📎 {att.filename} ({formatBytes(att.bytes)})
                      </div>
                    ))}
                    {!isResumeAttached && stagedAttachments.length === 0 && (
                      <span style={{ color: 'var(--text-3)' }}>None</span>
                    )}
                  </div>
                </div>
                <div className="email-preview__row">
                  <span className="email-preview__label">Email Tracking</span>
                  <div className="email-preview__value">
                    {!emailOptions?.isTrackingConfigured ? (
                      <span style={{ color: 'var(--text-3)' }}>
                        {emailOptions?.isProduction
                          ? 'Not tracked — open tracking is temporarily unavailable'
                          : 'Not tracked — no public HTTPS URL configured (PUBLIC_APP_URL)'}
                      </span>
                    ) : trackingEnabled && (isSelf || selectedConnection?.allowOpenTracking) ? (
                      <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                        ✓ Track email opens (approximate) — tracking pixel attached.
                      </span>
                    ) : trackingEnabled && !(isSelf || selectedConnection?.allowOpenTracking) ? (
                      <span style={{ color: 'var(--warn)', fontWeight: 600 }}>
                        ⚠️ Blocked by delegation permissions — will send without tracking.
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-3)' }}>Disabled (not tracked)</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP: COMPOSE ── */}
          {step === STEPS.COMPOSE && (
            <>
              {/* Identity & Sender Row */}
              <div className="gmail-meta-bar">
                {/* Mobile Collapsible Summary */}
                <div
                  className="gmail-meta-summary-mobile"
                  onClick={() => setIsSenderExpanded((prev) => !prev)}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isSenderExpanded}
                >
                  <div className="gmail-meta-summary-content">
                    <span className="gmail-meta-summary-chip">
                      <span className="gmail-meta-summary-chip-label">From:</span>{' '}
                      {selectedConnection?.email || 'Select Gmail account'}
                    </span>
                    {!isSelf && (
                      <span className="gmail-meta-summary-chip gmail-meta-summary-chip--delegated">
                        For: {applicantName}
                      </span>
                    )}
                  </div>
                  <span className="gmail-meta-summary-toggle">
                    {isSenderExpanded ? 'Hide ▴' : 'Edit ▾'}
                  </span>
                </div>

                {/* Full Selectors: visible on desktop, expandable on mobile */}
                <div className={`gmail-meta-details ${isSenderExpanded ? 'gmail-meta-details--expanded' : ''}`}>
                  <div className="gmail-meta-row">
                    <span className="gmail-meta-label">Applicant:</span>
                    <div className="gmail-meta-select-wrap">
                      <select
                        id="gmail-applicant-select"
                        className="gmail-meta-select"
                        value={selectedApplicantId}
                        onChange={(e) => handleApplicantChange(e.target.value)}
                        disabled={optionsLoading}
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} {m.id === user?.id ? '(you)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <span className="gmail-meta-label">From:</span>
                    <div className="gmail-meta-select-wrap">
                      <select
                        id="gmail-from-select"
                        className="gmail-meta-select"
                        value={selectedConnectionId}
                        onChange={(e) => setSelectedConnectionId(e.target.value)}
                        disabled={optionsLoading || !emailOptions?.connections?.length}
                        aria-label="Authorized From Gmail account"
                      >
                        {emailOptions?.connections?.length ? (
                          emailOptions.connections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.email} {c.isDefault ? '(default)' : ''}
                            </option>
                          ))
                        ) : (
                          <option value="">
                            {optionsLoading ? 'Loading accounts...' : selectedConnection?.email || 'No Gmail connected'}
                          </option>
                        )}
                      </select>
                    </div>
                  </div>

                  {!isSelf && emailOptions && (
                    <div className="gmail-delegation-alert">
                      <span aria-hidden="true">👥</span>
                      <span>
                        Delegated application: Email will be sent from {applicantName}&apos;s Gmail (
                        {selectedConnection?.email}) on their behalf by {user?.name}.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Recipient Chips: To */}
              <RecipientChipInput
                id="gmail-to-chips"
                label="To"
                recipients={toRecipients}
                onChange={setToRecipients}
                placeholder="Recruiter email address..."
                allRecipients={allRecipients}
                showCcToggle={!showCc}
                showBccToggle={!showBcc}
                onToggleCc={() => setShowCc(true)}
                onToggleBcc={() => setShowBcc(true)}
              />

              {/* Recipient Chips: Cc (Collapsible) */}
              {showCc && (
                <RecipientChipInput
                  id="gmail-cc-chips"
                  label="Cc"
                  recipients={ccRecipients}
                  onChange={setCcRecipients}
                  placeholder="Cc recipient..."
                  allRecipients={allRecipients}
                  showBccToggle={!showBcc}
                  onToggleBcc={() => setShowBcc(true)}
                  onCloseField={() => {
                    if (ccRecipients.length === 0) setShowCc(false);
                  }}
                />
              )}

              {/* Recipient Chips: Bcc (Collapsible) */}
              {showBcc && (
                <RecipientChipInput
                  id="gmail-bcc-chips"
                  label="Bcc"
                  recipients={bccRecipients}
                  onChange={setBccRecipients}
                  placeholder="Bcc recipient (kept private)..."
                  allRecipients={allRecipients}
                  onCloseField={() => {
                    if (bccRecipients.length === 0) setShowBcc(false);
                  }}
                />
              )}

              {/* Subject Field */}
              <div className="gmail-field-row gmail-field-row--subject">
                <input
                  id="gmail-subject-input"
                  type="text"
                  className="gmail-field-input gmail-field-input--subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  maxLength={500}
                />
              </div>

              {/* Rich Text Editor with Top Toolbar and In-Editor Char Counter */}
              <div className="gmail-message-container">
                <RichTextEditor
                  content={messageHtml || messageText}
                  onChange={({ html, text }) => {
                    setMessageHtml(html);
                    setMessageText(text);
                  }}
                  onKeyDown={handleComposerKeyDown}
                  charCount={messageText.length}
                  maxCharCount={10000}
                />
              </div>

              {/* Attachments Section: Resume + Local Files */}
              <div className="gmail-attachment-container">
                {/* Mobile Collapsible Header for Multiple Attachments */}
                {totalAttachmentCount > 2 && (
                  <div
                    className="gmail-attachment-mobile-header"
                    onClick={() => setAttachmentsCollapsed((prev) => !prev)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={!attachmentsCollapsed}
                  >
                    <span className="gmail-attachment-mobile-title">
                      📎 Attachments ({totalAttachmentCount}) • {formatBytes(totalAttachmentBytes)}
                    </span>
                    <span className="gmail-attachment-mobile-toggle">
                      {attachmentsCollapsed ? 'Show ▾' : 'Hide ▴'}
                    </span>
                  </div>
                )}

                {/* Attachment Chips */}
                <div className={`gmail-attachment-chips-wrap ${attachmentsCollapsed ? 'gmail-attachment-chips-wrap--collapsed' : ''}`}>
                  {/* Resume Chip */}
                  {isResumeAttached && selectedResume && (
                    <div className="gmail-attachment-chip gmail-attachment-chip--resume">
                      <div className="gmail-attachment-pdf-icon" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      </div>
                      <span className="gmail-attachment-filename" title={selectedResume.originalFilename}>
                        {selectedResume.originalFilename}
                      </span>
                      <span className="gmail-attachment-size">
                        ({formatBytes(selectedResume.bytes)})
                      </span>
                      <span className="gmail-badge-resume">Resume</span>

                      {/* Resume Switcher if applicant has multiple */}
                      {emailOptions?.resumes?.length > 1 && (
                        <div className="gmail-attachment-switch-btn" title="Switch attached resume">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
                          </svg>
                          <span className="gmail-attachment-switch-label">Switch</span>
                          <select
                            className="gmail-attachment-select-overlay"
                            value={selectedResumeId}
                            onChange={(e) => setSelectedResumeId(e.target.value)}
                            aria-label="Change attached resume"
                            title="Change attached resume"
                          >
                            {emailOptions.resumes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.originalFilename} {r.isDefault ? '(default)' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Detach Resume Button */}
                      <button
                        type="button"
                        className="gmail-attachment-remove-btn"
                        onClick={() => setIsResumeAttached(false)}
                        title="Remove resume attachment"
                        aria-label="Remove resume attachment"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  {/* Option to re-attach resume if detached */}
                  {!isResumeAttached && emailOptions?.resumes?.length > 0 && (
                    <button
                      type="button"
                      className="gmail-reattach-resume-btn"
                      onClick={() => {
                        setIsResumeAttached(true);
                        const def = emailOptions.resumes.find((r) => r.isDefault) || emailOptions.resumes[0];
                        setSelectedResumeId(def.id);
                      }}
                      title="Attach applicant's resume"
                    >
                      + Attach Resume
                    </button>
                  )}

                  {/* Staged Local Files Chips */}
                  {stagedAttachments.map((att) => (
                    <div key={att.publicId} className="gmail-attachment-chip">
                      <span className="gmail-attachment-icon" aria-hidden="true">📎</span>
                      <span className="gmail-attachment-filename" title={att.filename}>
                        {att.filename}
                      </span>
                      <span className="gmail-attachment-size">
                        ({formatBytes(att.bytes)})
                      </span>
                      <button
                        type="button"
                        className="gmail-attachment-remove-btn"
                        onClick={() => handleRemoveAttachment(att.publicId)}
                        title={`Remove ${att.filename}`}
                        aria-label={`Remove ${att.filename}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  {uploadingAttachment && (
                    <div className="gmail-attachment-chip gmail-attachment-chip--uploading">
                      <div className="loading-spinner loading-spinner-sm" />
                      <span>Uploading attachment...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Open Tracking Control (Phase 9) */}
              <div className="gmail-tracking-control">
                <label className="gmail-tracking-label" htmlFor="gmail-track-opens-checkbox">
                  <input
                    type="checkbox"
                    id="gmail-track-opens-checkbox"
                    checked={trackingEnabled && Boolean(emailOptions?.isTrackingConfigured)}
                    onChange={(e) => setTrackingEnabled(e.target.checked)}
                    disabled={!emailOptions?.isTrackingConfigured}
                  />
                  <span className="gmail-tracking-text">
                    Track email opens (approximate)
                  </span>
                </label>
                {!emailOptions?.isTrackingConfigured ? (
                  <p
                    className="gmail-tracking-warning"
                    style={{ color: emailOptions?.isProduction ? 'var(--warn)' : 'var(--text-3)' }}
                  >
                    {emailOptions?.isProduction
                      ? '⚠️ Open tracking is unavailable (PUBLIC_APP_URL is not configured on the server). Emails will still send normally.'
                      : 'ℹ️ Local development: no public HTTPS URL configured (PUBLIC_APP_URL). Email will send without tracking.'}
                  </p>
                ) : (
                  <>
                    {!isSelf && !selectedConnection?.allowOpenTracking && (
                      <p className="gmail-tracking-warning">
                        ⚠️ Tracking is not permitted for this delegated account (enable in Settings → Gmail).
                      </p>
                    )}
                  </>
                )}
              </div>
            </>
          )}

          {/* ── Bottom Action Bar (Fixed, matching screenshot) ── */}
          {step !== STEPS.RESULT && step !== STEPS.SENDING && (
            <div className="gmail-toolbar">
              <div className="gmail-toolbar__left">
                {step === STEPS.COMPOSE && (
                  <button
                    type="button"
                    className="gmail-send-btn"
                    onClick={handlePreview}
                    disabled={!isFormValid || optionsLoading}
                    id="gmail-review-send-btn"
                    title="Review & Send (Ctrl+Enter)"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13" />
                      <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                    <span>Send</span>
                  </button>
                )}

                {step === STEPS.PREVIEW && (
                  <>
                    <button
                      type="button"
                      className="gmail-action-secondary-btn"
                      onClick={handleBackToCompose}
                      disabled={sendLocked}
                    >
                      ← Edit
                    </button>
                    <button
                      type="button"
                      className="gmail-send-btn"
                      onClick={handleSend}
                      disabled={sendLocked}
                      id="gmail-confirm-send-btn"
                      title="Confirm & Send (Ctrl+Enter)"
                    >
                      {!sendLocked ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="22" y1="2" x2="11" y2="13" />
                          <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
                      ) : (
                        <div className="loading-spinner loading-spinner-sm" />
                      )}
                      <span>{sendLocked ? 'Sending...' : 'Confirm & Send'}</span>
                    </button>
                  </>
                )}

                {/* Save Draft Action */}
                {step === STEPS.COMPOSE && (
                  <button
                    type="button"
                    className="gmail-action-secondary-btn"
                    onClick={() => performSaveDraft(true)}
                    title="Save draft"
                    disabled={draftStatus === DRAFT_STATUS.SAVING}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                      <polyline points="17 21 17 13 7 13 7 21" />
                      <polyline points="7 3 7 8 15 8" />
                    </svg>
                    <span>Save Draft</span>
                  </button>
                )}

                {/* Local file attachment trigger button */}
                {step === STEPS.COMPOSE && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      style={{ display: 'none' }}
                      onChange={handleFileSelect}
                      accept=".pdf,.doc,.docx,.txt,.rtf,.png,.jpg,.jpeg,.csv,.xlsx,.zip"
                    />
                    <button
                      type="button"
                      className="gmail-action-secondary-btn"
                      onClick={() => fileInputRef.current?.click()}
                      title="Attach files (PDF, Word, images, text, up to 10 MB)"
                      aria-label="Attach local files"
                      disabled={uploadingAttachment}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                      <span>Attach</span>
                    </button>
                  </>
                )}
              </div>

              <div className="gmail-toolbar__right">
                <button
                  type="button"
                  className="gmail-discard-btn"
                  onClick={handleDiscard}
                  title="Discard draft"
                  aria-label="Discard draft"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EmailComposer;
