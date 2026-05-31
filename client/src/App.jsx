import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  FolderOpen,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserRound,
  UsersRound
} from 'lucide-react';
import { api } from './api.js';

const documentCategories = [
  'W-2',
  '1099',
  '1098',
  'K-1',
  '1095-A',
  'Business records',
  'Prior-year return',
  'IRS or state notice',
  'Other'
];

const taxReturnStatuses = ['not_started', 'queued', 'draft_ready', 'under_review', 'client_review', 'filed', 'blocked'];
const submissionStatuses = ['submitted', 'in_review', 'changes_requested', 'accepted'];

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [activeView, setActiveView] = useState(window.location.pathname.includes('dashboard') ? 'dashboard' : 'home');
  const [toast, setToast] = useState('');

  useEffect(() => {
    api
      .me()
      .then(({ user }) => {
        setUser(user);
        if (user) setActiveView('dashboard');
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 4500);
  };

  const handleAuthed = (nextUser) => {
    setUser(nextUser);
    setActiveView('dashboard');
    window.history.replaceState({}, '', '/dashboard');
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setActiveView('home');
    window.history.replaceState({}, '', '/');
  };

  if (loading) {
    return <FullPageStatus message="Loading portal" />;
  }

  return (
    <div className="app">
      {toast ? <div className="toast">{toast}</div> : null}
      {!user ? (
        <LandingPage
          authMode={authMode}
          setAuthMode={setAuthMode}
          onAuthed={handleAuthed}
          showToast={showToast}
        />
      ) : (
        <PortalShell user={user} activeView={activeView} setActiveView={setActiveView} onLogout={handleLogout}>
          {activeView === 'dashboard' ? <ClientDashboard user={user} setActiveView={setActiveView} /> : null}
          {activeView === 'questionnaire' ? <QuestionnairePage showToast={showToast} /> : null}
          {activeView === 'documents' ? <DocumentsPage showToast={showToast} /> : null}
          {activeView === 'admin' ? <AdminDashboard user={user} showToast={showToast} /> : null}
        </PortalShell>
      )}
    </div>
  );
}

function LandingPage({ authMode, setAuthMode, onAuthed, showToast }) {
  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="brand">
          <ShieldCheck size={22} />
          <span>LedgerWise Tax</span>
        </div>
        <button className="button ghost light" onClick={() => setAuthMode('login')}>
          <UserRound size={18} />
          Log in
        </button>
      </header>
      <section className="hero">
        <div className="hero-overlay" />
        <div className="hero-shell">
          <div className="hero-content">
            <p className="eyebrow">Private tax intake portal</p>
            <h1>LedgerWise Tax</h1>
            <p className="hero-copy">
              Upload tax documents, complete your intake, and keep your CPA review workflow in one secure account.
            </p>
            <div className="hero-actions">
              <button className="button primary" onClick={() => setAuthMode('register')}>
                <Mail size={18} />
                Create account
              </button>
              <a className="button secondary" href={api.googleAuthUrl}>
                <ShieldCheck size={18} />
                Continue with Google
              </a>
            </div>
          </div>
          <AuthPanel mode={authMode} setMode={setAuthMode} onAuthed={onAuthed} showToast={showToast} />
        </div>
      </section>
      <DashboardPreview />
      <HowItWorks />
    </main>
  );
}

function DashboardPreview() {
  return (
    <section className="dashboard-showcase">
      <div className="dashboard-showcase-inner">
        <div className="showcase-copy">
          <p className="eyebrow">Dashboard preview</p>
          <h2>Clients see the full tax workflow after login</h2>
          <p>
            The dashboard gives each user a clear place to finish intake, upload income forms, see document status, and track review progress.
          </p>
        </div>
        <div className="dashboard-mock" aria-label="Dashboard preview">
          <div className="preview-topbar">
            <span>
              <strong>Client dashboard</strong>
              <small>Tax year 2025</small>
            </span>
            <span className="preview-pill">Submitted</span>
          </div>
          <div className="preview-metrics">
            <div>
              <FileText size={18} />
              <span>Questionnaire</span>
              <strong>Complete</strong>
            </div>
            <div>
              <FolderOpen size={18} />
              <span>Documents</span>
              <strong>8 uploaded</strong>
            </div>
            <div>
              <Sparkles size={18} />
              <span>AI return</span>
              <strong>Queued</strong>
            </div>
          </div>
          <div className="preview-actions">
            <span>Upload W-2</span>
            <span>Upload 1099</span>
            <span>Add notice</span>
          </div>
          <div className="preview-list">
            <div>
              <span>W-2 - Acme Payroll.pdf</span>
              <strong>Uploaded</strong>
            </div>
            <div>
              <span>1099-INT - Bank.pdf</span>
              <strong>Uploaded</strong>
            </div>
            <div>
              <span>CPA review</span>
              <strong>In progress</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      title: 'Create your account',
      body: 'Sign in with Google or email so your questionnaire, documents, and review status stay tied to one private profile.'
    },
    {
      title: 'Fill out the questionnaire',
      body: 'Answer the structured tax questionnaire for your filing status, income, deductions, dependents, business activity, and consent.'
    },
    {
      title: 'Upload income forms and documents',
      body: 'Send W-2s, 1099s, K-1s, notices, prior-year returns, and supporting records directly to private S3 storage.'
    },
    {
      title: 'AI creates the tax return',
      body: 'The AI reviews the uploaded documents and questionnaire answers, then prepares a draft tax return for staff review.'
    },
    {
      title: 'CPA review',
      body: 'Admins and CPAs review submissions, request changes when needed, and track the return through completion.'
    }
  ];

  return (
    <section className="how-it-works">
      <div className="section-heading">
        <p className="eyebrow">How it works</p>
        <h2>How the application works from account to return</h2>
      </div>
      <div className="steps-grid">
        {steps.map((step, index) => (
          <article className="step-card" key={step.title}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function AuthPanel({ mode, setMode, onAuthed, showToast }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response =
        mode === 'register'
          ? await api.register(form)
          : await api.login({ email: form.email, password: form.password });
      onAuthed(response.user);
    } catch (error) {
      showToast(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-surface" aria-label="Authentication">
      <div className="auth-header">
        <div>
          <p className="eyebrow">{mode === 'register' ? 'New client' : 'Welcome back'}</p>
          <h2>{mode === 'register' ? 'Create your account' : 'Log in to your account'}</h2>
        </div>
        <button className="icon-button" onClick={() => setMode(mode === 'register' ? 'login' : 'register')} title="Switch auth mode">
          <UserRound size={18} />
        </button>
      </div>
      <a className="button google full" href={api.googleAuthUrl}>
        <ShieldCheck size={18} />
        Continue with Google
      </a>
      <div className="divider">or</div>
      <form className="stack" onSubmit={submit}>
        {mode === 'register' ? (
          <label>
            Name
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} autoComplete="name" />
          </label>
        ) : null}
        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            autoComplete="email"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            minLength={10}
            required
          />
        </label>
        <button className="button primary full" disabled={busy}>
          {busy ? 'Working...' : mode === 'register' ? 'Create account' : 'Log in'}
        </button>
      </form>
    </section>
  );
}

function PortalShell({ user, activeView, setActiveView, onLogout, children }) {
  const staff = ['admin', 'cpa'].includes(user.role);
  const nav = [
    { id: 'dashboard', label: 'Dashboard', icon: ClipboardCheck },
    { id: 'questionnaire', label: 'Questionnaire', icon: FileText },
    { id: 'documents', label: 'Documents', icon: UploadCloud },
    ...(staff ? [{ id: 'admin', label: 'Staff', icon: UsersRound }] : [])
  ];

  return (
    <div className="portal">
      <aside className="sidebar">
        <div className="brand dark">
          <ShieldCheck size={22} />
          <span>LedgerWise Tax</span>
        </div>
        <nav>
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={activeView === item.id ? 'nav-item active' : 'nav-item'}
                onClick={() => setActiveView(item.id)}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <button className="nav-item logout" onClick={onLogout}>
          <LogOut size={18} />
          Log out
        </button>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{user.role}</p>
            <h1>{user.name}</h1>
          </div>
          <div className="account-pill">
            <UserRound size={16} />
            {user.email}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

function ClientDashboard({ user, setActiveView }) {
  const [submission, setSubmission] = useState(null);
  const [documents, setDocuments] = useState([]);

  useEffect(() => {
    Promise.all([api.getSubmission(), api.listDocuments()]).then(([submissionResponse, documentsResponse]) => {
      setSubmission(submissionResponse.submission);
      setDocuments(documentsResponse.documents);
    });
  }, []);

  const uploadedCount = documents.filter((document) => document.status === 'uploaded').length;
  const submitted = submission && submission.status !== 'draft';

  return (
    <section className="page-grid">
      <div className="page-heading">
        <p className="eyebrow">Client workspace</p>
        <h2>Tax year {submission?.taxYear || 2025}</h2>
      </div>
      <div className="metric-row">
        <Metric icon={ClipboardCheck} label="Intake" value={submitted ? titleize(submission.status) : 'Draft'} tone={submitted ? 'good' : 'warn'} />
        <Metric icon={FolderOpen} label="Documents" value={`${uploadedCount} uploaded`} tone={uploadedCount ? 'good' : 'warn'} />
        <Metric icon={ShieldCheck} label="Account role" value={titleize(user.role)} />
      </div>
      <div className="action-band">
        <button className="button primary" onClick={() => setActiveView('questionnaire')}>
          <FileText size={18} />
          Open questionnaire
        </button>
        <button className="button secondary" onClick={() => setActiveView('documents')}>
          <UploadCloud size={18} />
          Upload documents
        </button>
      </div>
      <section className="panel">
        <div className="panel-header">
          <h3>Recent documents</h3>
          <span>{documents.length} total</span>
        </div>
        <DocumentList documents={documents.slice(0, 5)} />
      </section>
    </section>
  );
}

function QuestionnairePage({ showToast }) {
  const [template, setTemplate] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [answers, setAnswers] = useState(null);
  const [activeSection, setActiveSection] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.getQuestionnaire(), api.getSubmission()]).then(([templateResponse, submissionResponse]) => {
      setTemplate(templateResponse.template);
      setSubmission(submissionResponse.submission);
      setAnswers(submissionResponse.submission.answers);
    });
  }, []);

  const schema = template?.schema;
  const currentSection = schema?.sections?.[activeSection];
  const editable = submission && ['draft', 'changes_requested'].includes(submission.status);

  const updateAnswer = (path, value) => {
    setAnswers((current) => setAtPath(current, path, value));
  };

  const save = async () => {
    setBusy(true);
    try {
      const response = await api.saveSubmission(answers);
      setSubmission(response.submission);
      showToast('Questionnaire draft saved.');
    } catch (error) {
      showToast(error.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const response = await api.submitQuestionnaire(answers);
      setSubmission(response.submission);
      showToast('Questionnaire submitted for review.');
    } catch (error) {
      const fields = error.payload?.fields?.slice(0, 4).join(', ');
      showToast(fields ? `${error.message}: ${fields}` : error.message);
    } finally {
      setBusy(false);
    }
  };

  if (!schema || !answers) return <FullPageStatus message="Loading questionnaire" />;

  return (
    <section className="questionnaire-layout">
      <aside className="section-nav">
        <p className="eyebrow">{template.title}</p>
        {schema.sections.map((section, index) => (
          <button key={section.id} className={index === activeSection ? 'section-tab active' : 'section-tab'} onClick={() => setActiveSection(index)}>
            {section.title}
          </button>
        ))}
      </aside>
      <div className="panel form-panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{titleize(submission.status)}</p>
            <h2>{currentSection.title}</h2>
          </div>
          <div className="button-row">
            <button className="button secondary" onClick={save} disabled={!editable || busy}>
              <CheckCircle2 size={18} />
              Save
            </button>
            <button className="button primary" onClick={submit} disabled={!editable || busy}>
              <ClipboardCheck size={18} />
              Submit
            </button>
          </div>
        </div>
        <div className="form-grid">
          {currentSection.fields.map((field) => (
            <QuestionField key={field.path} field={field} answers={answers} updateAnswer={updateAnswer} disabled={!editable} />
          ))}
        </div>
      </div>
    </section>
  );
}

function QuestionField({ field, answers, updateAnswer, disabled, basePath = '' }) {
  const fullPath = basePath ? `${basePath}.${field.path}` : field.path;
  const value = getAtPath(answers, fullPath);

  if (field.type === 'repeater') {
    const rows = Array.isArray(value) ? value : [];
    const addRow = () => updateAnswer(fullPath, [...rows, createBlankItem(field.fields)]);
    const removeRow = (index) => updateAnswer(fullPath, rows.filter((_, rowIndex) => rowIndex !== index));
    const updateRow = (index, childPath, nextValue) => {
      const nextRows = rows.map((row, rowIndex) => (rowIndex === index ? setAtPath(row, childPath, nextValue) : row));
      updateAnswer(fullPath, nextRows);
    };

    return (
      <div className="repeater full-span">
        <div className="repeater-header">
          <h3>{field.label}</h3>
          <button className="button secondary" onClick={addRow} disabled={disabled} type="button">
            Add
          </button>
        </div>
        {rows.length === 0 ? <p className="muted">None added.</p> : null}
        {rows.map((row, index) => (
          <div className="repeater-item" key={index}>
            <div className="repeater-title">
              <strong>
                {field.label} {index + 1}
              </strong>
              <button className="icon-button danger" onClick={() => removeRow(index)} disabled={disabled} title="Remove" type="button">
                <AlertCircle size={16} />
              </button>
            </div>
            <div className="form-grid">
              {field.fields.map((child) => (
                <QuestionField
                  key={child.path}
                  field={child}
                  answers={row}
                  updateAnswer={(childPath, nextValue) => updateRow(index, childPath, nextValue)}
                  disabled={disabled}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (field.type === 'boolean') {
    return (
      <label className="check-row">
        <input type="checkbox" checked={Boolean(value)} disabled={disabled} onChange={(event) => updateAnswer(fullPath, event.target.checked)} />
        <span>{field.label}</span>
        {field.requiredTrue ? <small>required</small> : null}
      </label>
    );
  }

  if (field.type === 'textarea') {
    const handleText = (event) => updateAnswer(fullPath, event.target.value);
    return (
      <label className="full-span">
        {field.label}
        <textarea value={value || ''} disabled={disabled} onChange={handleText} onInput={handleText} rows={4} />
      </label>
    );
  }

  if (field.type === 'select') {
    return (
      <label>
        {field.label}
        <select value={value || ''} disabled={disabled} onChange={(event) => updateAnswer(fullPath, event.target.value)} required={field.required}>
          <option value="">Select</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === 'taglist') {
    return (
      <label>
        {field.label}
        <input
          value={Array.isArray(value) ? value.join(', ') : ''}
          disabled={disabled}
          onChange={(event) =>
            updateAnswer(
              fullPath,
              event.target.value
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean)
            )
          }
        />
      </label>
    );
  }

  const handleInput = (event) => updateAnswer(fullPath, field.type === 'number' ? numberOrNull(event.target.value) : event.target.value);

  return (
    <label>
      {field.label}
      <input
        type={field.type || 'text'}
        value={value ?? ''}
        disabled={disabled}
        required={field.required}
        min={field.min}
        max={field.max}
        maxLength={field.maxLength}
        onChange={handleInput}
        onInput={handleInput}
      />
    </label>
  );
}

function DocumentsPage({ showToast }) {
  const [documents, setDocuments] = useState([]);
  const [file, setFile] = useState(null);
  const [category, setCategory] = useState('W-2');
  const [taxYear, setTaxYear] = useState(2025);
  const [busy, setBusy] = useState(false);

  const loadDocuments = () => api.listDocuments().then(({ documents }) => setDocuments(documents));
  useEffect(() => {
    loadDocuments();
  }, []);

  const upload = async (event) => {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const { upload, document } = await api.presignDocument({
        filename: file.name,
        contentType: file.type || 'application/octet-stream',
        byteSize: file.size,
        category,
        taxYear
      });
      const putResponse = await fetch(upload.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file
      });
      if (!putResponse.ok) throw new Error(`S3 upload failed with ${putResponse.status}`);
      await api.completeDocument(document.id);
      setFile(null);
      await loadDocuments();
      showToast('Document uploaded.');
    } catch (error) {
      showToast(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-grid">
      <div className="page-heading">
        <p className="eyebrow">Private S3 upload</p>
        <h2>Tax documents</h2>
      </div>
      <form className="panel upload-panel" onSubmit={upload}>
        <label>
          Document category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {documentCategories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Tax year
          <input type="number" value={taxYear} onChange={(event) => setTaxYear(Number(event.target.value))} />
        </label>
        <label className="file-picker">
          <UploadCloud size={22} />
          <span>{file ? file.name : 'Choose file'}</span>
          <input type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} />
        </label>
        <button className="button primary" disabled={!file || busy}>
          <UploadCloud size={18} />
          {busy ? 'Uploading...' : 'Upload'}
        </button>
      </form>
      <section className="panel">
        <div className="panel-header">
          <h3>Uploaded documents</h3>
          <span>{documents.length} files</span>
        </div>
        <DocumentList documents={documents} />
      </section>
    </section>
  );
}

function AdminDashboard({ user, showToast }) {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const load = async () => {
    const [overviewResponse, usersResponse, submissionsResponse] = await Promise.all([
      api.adminOverview(),
      api.adminUsers(),
      api.adminSubmissions()
    ]);
    setOverview(overviewResponse.overview);
    setUsers(usersResponse.users);
    setSubmissions(submissionsResponse.submissions);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api.adminSubmission(selectedId).then((response) => {
      setDetail(response);
      setReviewNotes(response.submission.reviewNotes || '');
    });
  }, [selectedId]);

  const updateRole = async (id, role) => {
    try {
      await api.adminUpdateRole(id, role);
      await load();
      showToast('Role updated.');
    } catch (error) {
      showToast(error.message);
    }
  };

  const updateSubmission = async (status) => {
    if (!detail) return;
    try {
      await api.adminUpdateSubmissionStatus(detail.submission.id, { status, reviewNotes });
      const next = await api.adminSubmission(detail.submission.id);
      setDetail(next);
      await load();
      showToast('Submission updated.');
    } catch (error) {
      showToast(error.message);
    }
  };

  const updateTaxReturn = async (status) => {
    if (!detail?.taxReturn) return;
    try {
      await api.adminUpdateTaxReturn(detail.taxReturn.id, { status, notes: detail.taxReturn.notes || '' });
      const next = await api.adminSubmission(detail.submission.id);
      setDetail(next);
      await load();
      showToast('Tax return status updated.');
    } catch (error) {
      showToast(error.message);
    }
  };

  if (!overview) return <FullPageStatus message="Loading staff dashboard" />;

  return (
    <section className="admin-layout">
      <div className="page-heading full-span">
        <p className="eyebrow">Staff workspace</p>
        <h2>Review queue</h2>
      </div>
      <div className="metric-row full-span">
        <Metric icon={UsersRound} label="Clients" value={overview.clients} />
        <Metric icon={ClipboardCheck} label="Submitted intakes" value={overview.submissions} />
        <Metric icon={FolderOpen} label="Uploaded docs" value={overview.documents} />
        <Metric icon={FileText} label="Returns ready/reviewing" value={overview.returnsReady} />
      </div>
      <section className="panel queue-panel">
        <div className="panel-header">
          <h3>Questionnaires</h3>
          <span>{submissions.length} submitted</span>
        </div>
        <div className="table-list">
          {submissions.map((submission) => (
            <button
              className={selectedId === submission.id ? 'table-row active' : 'table-row'}
              key={submission.id}
              onClick={() => setSelectedId(submission.id)}
            >
              <span>
                <strong>{submission.user_name}</strong>
                <small>{submission.user_email}</small>
              </span>
              <span className="status-pills">
                <small>{titleize(submission.status)}</small>
                <small>{titleize(submission.tax_return_status || 'not_started')}</small>
              </span>
              <Eye size={16} />
            </button>
          ))}
        </div>
      </section>
      <section className="panel detail-panel">
        {!detail ? (
          <EmptyState icon={ClipboardCheck} title="Select a questionnaire" />
        ) : (
          <>
            <div className="panel-header">
              <div>
                <p className="eyebrow">
                  {detail.submission.templateTitle} v{detail.submission.templateVersion}
                </p>
                <h3>{detail.submission.user.name}</h3>
                <span>{detail.submission.user.email}</span>
              </div>
              <select value={detail.submission.status} onChange={(event) => updateSubmission(event.target.value)}>
                {submissionStatuses.map((status) => (
                  <option key={status} value={status}>
                    {titleize(status)}
                  </option>
                ))}
              </select>
            </div>
            <label className="full-span">
              Review notes
              <textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} rows={3} />
            </label>
            <button className="button secondary" onClick={() => updateSubmission(detail.submission.status)}>
              <CheckCircle2 size={18} />
              Save review notes
            </button>
            {detail.taxReturn ? (
              <div className="tax-return-strip">
                <span>Tax return</span>
                <select value={detail.taxReturn.status} onChange={(event) => updateTaxReturn(event.target.value)}>
                  {taxReturnStatuses.map((status) => (
                    <option key={status} value={status}>
                      {titleize(status)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="answer-viewer">
              <h4>Questionnaire JSON</h4>
              <pre>{JSON.stringify(detail.submission.answers, null, 2)}</pre>
            </div>
            <div className="answer-viewer">
              <h4>Client documents</h4>
              <DocumentList documents={detail.documents} />
            </div>
          </>
        )}
      </section>
      <section className="panel full-span">
        <div className="panel-header">
          <h3>Users</h3>
          <span>{users.length} accounts</span>
        </div>
        <div className="user-grid">
          {users.map((account) => (
            <div className="user-row" key={account.id}>
              <span>
                <strong>{account.name}</strong>
                <small>{account.email}</small>
              </span>
              <select value={account.role} disabled={user.role !== 'admin'} onChange={(event) => updateRole(account.id, event.target.value)}>
                <option value="client">Client</option>
                <option value="cpa">CPA</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}

function Metric({ icon: Icon, label, value, tone }) {
  return (
    <div className={`metric ${tone || ''}`}>
      <Icon size={20} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function DocumentList({ documents }) {
  if (!documents?.length) return <EmptyState icon={FolderOpen} title="No documents yet" />;
  return (
    <div className="document-list">
      {documents.map((document) => (
        <div className="document-row" key={document.id}>
          <FileText size={18} />
          <span>
            <strong>{document.originalFilename}</strong>
            <small>
              {document.category} · {document.taxYear} · {titleize(document.status)}
            </small>
          </span>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, title }) {
  return (
    <div className="empty-state">
      <Icon size={24} />
      <span>{title}</span>
    </div>
  );
}

function FullPageStatus({ message }) {
  return (
    <div className="full-status">
      <ShieldCheck size={28} />
      <span>{message}</span>
    </div>
  );
}

function getAtPath(object, path) {
  return String(path)
    .split('.')
    .reduce((current, part) => (current && Object.hasOwn(current, part) ? current[part] : undefined), object);
}

function setAtPath(object, path, value) {
  const next = Array.isArray(object) ? [...object] : { ...object };
  const parts = String(path).split('.');
  let cursor = next;
  parts.forEach((part, index) => {
    if (index === parts.length - 1) {
      cursor[part] = value;
      return;
    }
    const child = cursor[part];
    cursor[part] = Array.isArray(child) ? [...child] : { ...(child || {}) };
    cursor = cursor[part];
  });
  return next;
}

function createBlankItem(fields) {
  return fields.reduce((item, field) => {
    const value = field.type === 'boolean' ? false : field.type === 'number' ? null : '';
    return setAtPath(item, field.path, value);
  }, {});
}

function numberOrNull(value) {
  return value === '' ? null : Number(value);
}

function titleize(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
