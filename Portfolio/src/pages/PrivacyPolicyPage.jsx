import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import { company } from '../data/company.js'
import { emailHref, phoneHref } from '../utils/format.js'
import { usePageTitle } from '../utils/usePageTitle.js'

// Date this policy last changed. Update it whenever the text below changes.
const LAST_UPDATED = '22 December 2026'

const GOOGLE_POLICY = 'https://developers.google.com/terms/api-services-user-data-policy'
const GOOGLE_PERMISSIONS = 'https://myaccount.google.com/connections'

/**
 * Privacy Policy. Every statement here must match how the website and the project management
 * application (Admin app and Server) actually work. Change the text when the system changes.
 */
const sections = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    body: (
      <>
        <p>
          This policy explains how {company.name} ({company.city}) handles personal information on this website and in our project management application, which
          our team, clients, architects, consultants, site teams and contractors use to share project drawings and documents.
        </p>
        <p>
          Contact details for any privacy question are at the end of this page, under <a href="#contact">Contact us</a>.
        </p>
      </>
    ),
  },
  {
    id: 'website',
    title: 'This website',
    body: (
      <>
        <p>You can browse this website without an account. We do not use advertising or analytics tools on it.</p>
        <ul>
          <li>
            <strong>Enquiry form.</strong> The “Start a project” form currently checks your details in your browser only. It does not send them to us or store them
            anywhere. Please call or e-mail us to reach us.
          </li>
          <li>
            <strong>Fonts.</strong> The website loads its typefaces from Google Fonts, so your browser connects to Google’s servers, which receive your IP address as
            part of that request.
          </li>
          <li>
            <strong>Maps.</strong> “Open in Google Maps” takes you to Google Maps. Google’s own privacy policy applies there.
          </li>
          <li>
            <strong>Project login.</strong> Signing in sends your e-mail, mobile number or username and your password to our application server to check them (see
            below).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'app-data',
    title: 'Information the project application keeps',
    body: (
      <>
        <p>Accounts are created by our administrators for people working on our projects. For each account we keep:</p>
        <ul>
          <li>Name, e-mail address, and where given, mobile number, username and designation.</li>
          <li>Your password, stored only as a one-way hash (never in readable form).</li>
          <li>Your roles and which projects and disciplines you may access.</li>
          <li>Sign-in details: time of last sign-in, failed sign-in attempts and temporary locks.</li>
          <li>
            An activity record of actions in the application (for example uploads, approvals, views and downloads of drawings, archiving and deletion), with the
            date, the person and the IP address.
          </li>
        </ul>
        <p>For drawings and documents we keep their details in our database:</p>
        <ul>
          <li>Number, title, discipline, floor, version, classification, approval status, review comments and remarks.</li>
          <li>File name, type, size, a checksum, and the identifier of the file in Google Drive.</li>
        </ul>
        <p>
          The files themselves are not stored on our servers or in our database. They are stored in Google Drive, as explained below.
        </p>
        <p>
          When you sign in, the application sets one essential cookie, which keeps you signed in securely. It cannot be read by page scripts, and it is not used
          for tracking or advertising. The application also remembers a few display preferences in your browser.
        </p>
      </>
    ),
  },
  {
    id: 'google-drive',
    title: 'Google sign-in and Google Drive',
    body: (
      <>
        <p>
          Each project’s drawings and documents are stored in a Google Drive account chosen for that project, normally the client’s or the project’s own Google
          account. Our Principal Admin connects that account to the project using Google sign-in (OAuth). People using the application never need that Google
          account’s password.
        </p>
        <h3>Permissions we ask Google for</h3>
        <ul>
          <li>
            <strong>
              <code>drive.file</code>
            </strong>{' '}
            – see, create and manage only the files and folders that our application itself creates in that Google Drive. The application cannot see, open or
            change any other file in the account.
          </li>
          <li>
            <strong>
              <code>openid</code> and <code>email</code>
            </strong>{' '}
            – the e-mail address and account identifier of the connected Google account, so we can show which account a project uses and make sure the same account
            is used each time.
          </li>
        </ul>
        <h3>What we do with Google data</h3>
        <ul>
          <li>Create the project’s folders (Drawings, by discipline; Documents; Transmittals).</li>
          <li>Upload files that authorised project members send through the application.</li>
          <li>Send a file back to an authorised person who asks to view or download it.</li>
          <li>Move files to that Google Drive’s Trash when an administrator deletes them, and take them back out if they are recovered.</li>
          <li>Read the account’s storage use, to warn the administrator when space is running out.</li>
        </ul>
        <p>We keep the Google account’s e-mail address, account identifier and an encrypted sign-in token on our server, so the connection keeps working.</p>
        <h3>Google API Services User Data Policy and Limited Use</h3>
        <p>
          Our use and transfer of information received from Google APIs follows the{' '}
          <a href={GOOGLE_POLICY} target="_blank" rel="noreferrer">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. In particular:
        </p>
        <ul>
          <li>We use Google data only to provide the file storage features described above, which people can see in the application.</li>
          <li>We do not sell Google data, and do not use or transfer it for advertising, profiling or credit decisions.</li>
          <li>We do not use Google data to train artificial intelligence or machine learning models.</li>
          <li>
            Our staff do not read the contents of files except where an authorised user asks to see them as part of the project, where needed for security, or where
            the law requires it.
          </li>
          <li>Google data is shared only as described under “Who can see your information”.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who can see your information',
    body: (
      <>
        <ul>
          <li>
            <strong>People on the same project</strong>, according to their role and permissions. For example, site teams and contractors see only the current
            approved (GFC) drawings; drawings waiting for review are seen only by the people allowed to review them and by the person who uploaded them.
          </li>
          <li>
            <strong>Our administrators</strong>, who manage accounts, projects and storage.
          </li>
          <li>
            <strong>Service providers that run the system for us</strong>: Google (Drive storage and sign-in), and the companies that host our website, application
            server and database. They process data only to provide those services.
          </li>
          <li>
            <strong>Authorities</strong>, where the law requires it.
          </li>
        </ul>
        <p>
          Files are never made public. The application does not create Google Drive sharing links; files are opened only through the application after a
          permission check, using a one-time link that expires after one minute.
        </p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep information',
    body: (
      <>
        <ul>
          <li>Account, project, drawing and activity records are kept while they are needed for the project and as its record afterwards.</li>
          <li>
            Files stay in the project’s Google Drive until an administrator deletes them in the application. Archived files are kept until someone deletes them.
          </li>
          <li>
            Deleted files go to that Google Drive’s Trash, where Google normally keeps them for 30 days before removing them permanently. The record that the file
            existed, who deleted it and why is kept.
          </li>
          <li>When a project’s Google Drive is disconnected, the saved Google sign-in token is deleted from our server. The files stay in that Google account.</li>
          <li>Unfinished uploads expire after 24 hours.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'your-choices',
    title: 'Removing access and your requests',
    body: (
      <>
        <p>The owner of a connected Google account can stop our application’s access at any time, in either of these ways:</p>
        <ul>
          <li>
            In Google: open{' '}
            <a href={GOOGLE_PERMISSIONS} target="_blank" rel="noreferrer">
              Google Account → Security → Your connections to third-party apps &amp; services
            </a>
            , choose “Aditya Constructions” and remove its access.
          </li>
          <li>Ask us to disconnect the project’s Google Drive. Our Principal Admin disconnects it, and we delete the saved sign-in token.</li>
        </ul>
        <p>
          After access is removed, the files remain in that Google Drive and belong to that account; we can no longer open them. To have records about you
          corrected or deleted, or to ask what we hold about you, contact us. Some project records may need to be kept, for example where they form part of the
          project’s approval history or the law requires them.
        </p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'How we protect information',
    body: (
      <ul>
        <li>Passwords are stored only as one-way hashes. Repeated failed sign-ins lock the account temporarily.</li>
        <li>Saved Google sign-in tokens are encrypted on our server and are never sent to your browser.</li>
        <li>Every request is checked on our server against the person’s role, project and discipline access, not only in the screen they see.</li>
        <li>Uploaded files are checked for their real file type, and only common drawing, document and image types are accepted.</li>
        <li>Important actions are recorded in an activity log.</li>
      </ul>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>If we change how we handle information, we will update this page and the date at the top.</p>,
  },
]

export default function PrivacyPolicyPage() {
  usePageTitle('Privacy Policy')

  return (
    <>
      <PageHeader eyebrow={`Last updated ${LAST_UPDATED}`} title="Privacy Policy" intro="How we handle personal information on this website and in our project application, including Google Drive." />

      <div className="section-y">
        <div className="container-site grid gap-12 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow mb-4">On this page</p>
            <ol className="grid gap-1 border-l border-line">
              {[...sections, { id: 'contact', title: 'Contact us' }].map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="-ml-px block border-l border-transparent py-1.5 pl-4 text-sm text-muted no-underline transition-colors hover:border-bronze hover:text-chocolate"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article
            className={[
              'max-w-[72ch] text-[1.0625rem]',
              // Policy text: readable lists, sub-headings, links and code names.
              '[&_section>div>ul]:grid [&_section>div>ul]:list-disc [&_section>div>ul]:gap-2 [&_section>div>ul]:pl-6 [&_section>div>ul]:marker:text-bronze',
              '[&_h3]:mt-4 [&_h3]:text-2xl',
              '[&_a]:text-bronze-deep [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-chocolate',
              '[&_strong]:font-semibold [&_strong]:text-chocolate',
              '[&_code]:rounded [&_code]:bg-cream [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.9em]',
            ].join(' ')}
          >
            {sections.map((section) => (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-28 border-b border-line pb-10 mb-10">
                <h2 id={`${section.id}-title`} className="text-subtitle">
                  {section.title}
                </h2>
                <div className="mt-5 grid gap-4">{section.body}</div>
              </section>
            ))}

            <section id="contact" aria-labelledby="contact-title" className="scroll-mt-28">
              <h2 id="contact-title" className="text-subtitle">
                Contact us
              </h2>
              <div className="mt-5 grid gap-4">
                <p>For any question about this policy or your information, contact:</p>
                <address className="border border-line bg-white p-6 not-italic shadow-soft">
                  <p className="font-serif text-xl text-chocolate">{company.name}</p>
                  <p className="mt-2">{company.address}</p>
                  <ul className="mt-3 grid gap-1">
                    {company.emails.map((email) => (
                      <li key={email}>
                        <a href={emailHref(email)}>{email}</a>
                      </li>
                    ))}
                    {company.phones.map((phone) => (
                      <li key={phone}>
                        <a href={phoneHref(phone)}>{phone}</a>
                      </li>
                    ))}
                  </ul>
                </address>
                <p>
                  You can also reach us through the <Link to="/contact">Contact</Link> page.
                </p>
              </div>
            </section>
          </article>
        </div>
      </div>
    </>
  )
}
