import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

const BoardIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="9" y1="9" x2="9" y2="20" />
  </svg>
);

const MailIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const ResumeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
  </svg>
);

const PublicHomePage = () => {
  const { user } = useAuth();

  return (
    <div className="public-container">
      <section className="public-hero">
        <div className="public-hero__copy">
          <span className="public-kicker">Collaborative job applications</span>
          <h1 className="public-hero__title">ApplyTogether</h1>
          <p className="public-hero__sub">
            A private, collaborative platform for student groups to track internships and job
            opportunities, manage resume versions, and send job application and referral emails
            directly through Gmail &mdash; together.
          </p>

          <div className="public-hero__actions">
            {user ? (
              <Link className="btn-brand" to="/home">
                Open your dashboard
              </Link>
            ) : (
              <>
                <Link className="btn-brand" to="/register">
                  Create an account
                </Link>
                <Link className="btn-ghost" to="/login">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>

        <aside className="public-hero__card" aria-label="How ApplyTogether uses Gmail">
          <span className="public-hero__card-kicker">Gmail, on your terms</span>
          <h2>Send applications without leaving the workspace</h2>
          <ul className="public-check-list">
            <li>Connect your Gmail account with Google OAuth2.</li>
            <li>ApplyTogether only sends emails you explicitly initiate.</li>
            <li>Your inbox is never read, scanned, or modified.</li>
            <li>Refresh tokens are encrypted at rest; access tokens stay in memory.</li>
          </ul>
        </aside>
      </section>

      <section className="public-features" aria-label="Core features">
        <article className="public-feature">
          <span className="public-feature__icon">
            <BoardIcon />
          </span>
          <h2>Shared opportunity board</h2>
          <p>
            Post internships and jobs once, then track deadlines and application statuses with your
            group.
          </p>
        </article>

        <article className="public-feature">
          <span className="public-feature__icon">
            <MailIcon />
          </span>
          <h2>Gmail application sending</h2>
          <p>
            Compose and send job application or referral emails through your connected Gmail
            account.
          </p>
        </article>

        <article className="public-feature">
          <span className="public-feature__icon">
            <ResumeIcon />
          </span>
          <h2>Resume vault</h2>
          <p>
            Keep multiple resume versions organized and attach the right one to every application.
          </p>
        </article>
      </section>

      <section className="public-note">
        <h2>How we use your Google data</h2>
        <p>
          ApplyTogether requests only your basic Google profile email address
          (<code>openid</code>, <code>userinfo.email</code>) and permission to send email on your
          behalf (<code>gmail.send</code>). We use this access strictly to send job application and
          referral emails that you explicitly initiate. We never read your inbox, and we do not
          sell or share your email content or attachments with third parties or use them to train
          AI models.
        </p>
        <p>
          You can revoke access at any time from your{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            Google Account permissions
          </a>
          . Read our <Link to="/privacy">Privacy Policy</Link> and{' '}
          <Link to="/terms">Terms of Service</Link> for details.
        </p>
      </section>
    </div>
  );
};

export default PublicHomePage;
