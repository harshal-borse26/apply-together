import React from 'react';
import { Link } from 'react-router-dom';

const PrivacyPolicyPage = () => (
  <div className="public-container">
    <article className="public-legal">
      <span className="public-kicker">Legal</span>
      <h1>Privacy Policy</h1>
      <p className="public-legal__meta">Effective date: December 4, 2026</p>

      <p>
        ApplyTogether (&ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) operates the
        ApplyTogether web application available at{' '}
        <a href="https://apply-together.onrender.com">https://apply-together.onrender.com</a> (the
        &ldquo;Service&rdquo;). This Privacy Policy explains what information we collect, how we
        use it, and the choices you have.
      </p>

      <section>
        <h2>1. Google user data we access</h2>
        <p>
          When you connect your Google account, ApplyTogether requests only the following OAuth
          scopes:
        </p>
        <ul>
          <li>
            <strong>openid</strong> and <strong>userinfo.email</strong> &mdash; to read your Google
            account email address so we can identify and display the connected account.
          </li>
          <li>
            <strong>https://www.googleapis.com/auth/gmail.send</strong> &mdash; permission to send
            email on your behalf.
          </li>
        </ul>
        <p>
          We do not request access to read, modify, or delete your Gmail messages, labels, or
          settings.
        </p>
      </section>

      <section>
        <h2>2. How we use Google user data</h2>
        <p>
          Google user data is used strictly to send job application and referral emails that you
          explicitly initiate from within ApplyTogether. We do not use Google user data for
          advertising, profiling, or any purpose unrelated to the application-sending feature you
          request.
        </p>
      </section>

      <section>
        <h2>3. Data storage and security</h2>
        <ul>
          <li>
            OAuth refresh tokens are encrypted at rest using AES-256-GCM with a unique
            initialization vector and authentication tag before being stored in our database.
          </li>
          <li>
            Google access tokens are short-lived and held in memory only; they are never written to
            persistent storage.
          </li>
          <li>
            Email content and attachments are not sold, rented, or shared with third parties, and
            are not used to train AI models.
          </li>
          <li>Authentication cookies are HTTP-only and marked Secure in production.</li>
        </ul>
      </section>

      <section>
        <h2>4. Revoking access and deleting your data</h2>
        <p>
          You can revoke ApplyTogether&rsquo;s access to your Google account at any time at{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            https://myaccount.google.com/permissions
          </a>
          . Revoking access stops all future Gmail sending from ApplyTogether.
        </p>
        <p>
          To request deletion of your ApplyTogether account and associated data (including stored
          Gmail connection records), contact the project maintainer using the contact information in
          the ApplyTogether GitHub repository. We will process deletion requests within 30 days.
        </p>
      </section>

      <section>
        <h2>5. Google API Services User Data Policy</h2>
        <p className="public-legal__callout">
          ApplyTogether&apos;s use and transfer of information received from Google APIs to any
          other app will adhere to the Google API Services User Data Policy, including the Limited
          Use requirements.
        </p>
        <p>
          You can read the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
          >
            Google API Services User Data Policy
          </a>{' '}
          for more information.
        </p>
      </section>

      <section>
        <h2>6. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy from time to time. Material changes will be posted on
          this page with an updated effective date.
        </p>
      </section>

      <p className="public-legal__back">
        <Link to="/">&larr; Back to ApplyTogether</Link>
      </p>
    </article>
  </div>
);

export default PrivacyPolicyPage;
