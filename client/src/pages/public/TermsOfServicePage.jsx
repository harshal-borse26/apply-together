import React from 'react';
import { Link } from 'react-router-dom';

const TermsOfServicePage = () => (
  <div className="public-container">
    <article className="public-legal">
      <span className="public-kicker">Legal</span>
      <h1>Terms of Service</h1>
      <p className="public-legal__meta">Effective date: December 4, 2026</p>

      <p>
        These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of ApplyTogether
        (the &ldquo;Service&rdquo;), operated at{' '}
        <a href="https://apply-together.onrender.com">https://apply-together.onrender.com</a>. By
        creating an account or using the Service, you agree to these Terms.
      </p>

      <section>
        <h2>1. The service</h2>
        <p>
          ApplyTogether is a private, collaborative platform for student groups to track job and
          internship opportunities, manage resume versions, and send job application or referral
          emails through a Gmail account that you connect.
        </p>
      </section>

      <section>
        <h2>2. Accounts</h2>
        <p>
          You are responsible for maintaining the confidentiality of your account credentials and
          for all activity that occurs under your account. You must provide accurate information
          and be old enough to form a binding contract in your jurisdiction.
        </p>
      </section>

      <section>
        <h2>3. Acceptable use</h2>
        <ul>
          <li>Do not use the Service to send spam, unsolicited bulk email, or unlawful content.</li>
          <li>Do not attempt to access accounts, data, or groups you are not authorized to use.</li>
          <li>Do not interfere with the operation, security, or integrity of the Service.</li>
          <li>Do not use the Service in violation of Google&rsquo;s terms or applicable law.</li>
        </ul>
      </section>

      <section>
        <h2>4. Gmail integration</h2>
        <p>
          If you connect a Google account, you authorize ApplyTogether to send email on your behalf
          using the <code>gmail.send</code> scope, strictly for messages you explicitly initiate.
          You can revoke this access at any time from your{' '}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            Google Account permissions
          </a>
          . Your use of Google services is also governed by Google&rsquo;s own terms and policies.
        </p>
      </section>

      <section>
        <h2>5. Your content</h2>
        <p>
          You retain ownership of the content you submit, including opportunity listings, notes,
          resumes, and email content. You grant ApplyTogether the limited rights necessary to store,
          process, and transmit that content to provide the Service. You are responsible for
          ensuring you have the right to share any content you upload.
        </p>
      </section>

      <section>
        <h2>6. Availability and changes</h2>
        <p>
          The Service is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. We
          may modify, suspend, or discontinue features at any time. We do not guarantee
          uninterrupted or error-free operation.
        </p>
      </section>

      <section>
        <h2>7. Termination</h2>
        <p>
          You may stop using the Service at any time. We may suspend or terminate access for
          violations of these Terms or to protect the Service and its users.
        </p>
      </section>

      <section>
        <h2>8. Disclaimer and limitation of liability</h2>
        <p>
          To the maximum extent permitted by law, ApplyTogether is not liable for indirect,
          incidental, special, or consequential damages, or for lost data, lost opportunities, or
          lost profits arising from your use of the Service. ApplyTogether does not guarantee any
          employment outcome.
        </p>
      </section>

      <section>
        <h2>9. Changes to these terms</h2>
        <p>
          We may update these Terms from time to time. Material changes will be posted on this page
          with an updated effective date. Continued use of the Service after changes take effect
          constitutes acceptance of the revised Terms.
        </p>
      </section>

      <section>
        <h2>10. Contact</h2>
        <p>
          Questions about these Terms can be directed to the project maintainer using the contact
          information in the ApplyTogether GitHub repository.
        </p>
      </section>

      <p className="public-legal__back">
        <Link to="/">&larr; Back to ApplyTogether</Link>
      </p>
    </article>
  </div>
);

export default TermsOfServicePage;
