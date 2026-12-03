import { useEffect, useRef, useState } from 'react';
import { Wordmark } from './components/wordmark';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button, DatePicker, Dialog, Dropdown, ErrorState, Field, Icon, ToastProvider, useEscapeLayer, useToast } from './components';
import type { IconName } from './components';
import { useAuth } from './auth-gate';
import { useLoad, useStore } from './store-context';
import { onRefNoticesChanged } from './ref-notices-event';
import { NewPasswordForm } from './change-password';
import { LanguageSwitch } from './language-switch';
import { ThemeSwitch } from './theme-switch';
import { useT, errorText } from './i18n';
import { todayIso } from './screens/flows-logic';
import { usePanel } from './panels/use-panel';
import { PanelToggle } from './panels/panel-toggle';
import panelStyles from './panels/panel.module.css';
import styles from './shell.module.css';
import side from './sidebar.module.css';
import account from './account-menu.module.css';
import { NavGroup } from './nav-group';

/** What the shell offers to the screen inside it (read with `useOutletContext`). */
export interface ShellContext {
  openCreateFlow: () => void;
}

function NavItem({ to, icon, children, attention }: { to: string; icon: IconName; children: string; /** The accessible name of a dot that asks for attention, or undefined for none. */ attention?: string }) {
  return (
    <NavLink to={to} className={side.link}>
      <Icon name={icon} size={20} />
      {children}
      {attention ? <span className={side.dot} role="img" aria-label={attention} /> : null}
    </NavLink>
  );
}

function RailLink({ to, icon, label, attention }: { to: string; icon: IconName; label: string; attention?: string }) {
  return (
    <NavLink to={to} className={side.railLink} aria-label={attention ? `${label}. ${attention}` : label} title={label}>
      <Icon name={icon} size={20} />
      {attention ? <span className={side.railDot} aria-hidden="true" /> : null}
    </NavLink>
  );
}

/** Language, theme, change password and sign out: the same controls in the open footer and in the rail's popover. */
function AccountControls({ onChangePassword }: { onChangePassword: () => void }) {
  const t = useT();
  const auth = useAuth();
  const [signOutProblem, setSignOutProblem] = useState(false);
  return (
    <>
      <div className={account.prefs}>
        <LanguageSwitch width="100%" />
        <ThemeSwitch width="100%" />
      </div>
      {auth ? (
        <div className={account.signOut}>
          <Button block onClick={onChangePassword}>
            {t('nav.changePassword')}
          </Button>
          <Button
            block
            onClick={() => {
              setSignOutProblem(false);
              auth.signOut().catch(() => setSignOutProblem(true));
            }}
          >
            {t('nav.signOut')}
          </Button>
          {signOutProblem ? <span role="alert" className={account.signOutProblem}>{t('nav.signOutFailed')}</span> : null}
        </div>
      ) : null}
    </>
  );
}

/** The one user button of the rail. It opens a popover with the name, the role and the controls of the open footer. */
function UserMenu({ name, role, onChangePassword }: { name: string; role: string; onChangePassword: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent): void => {
      const target = e.target instanceof Element ? e.target : null;
      // The language and theme lists are drawn on document.body: a click in them is not outside.
      if (!target || pop.current?.contains(target) || button.current?.contains(target) || target.closest('[role="listbox"]')) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  // Escape closes the menu unless a list opened from it is on top: that one closes first.
  useEscapeLayer(open, () => {
    setOpen(false);
    button.current?.focus();
  });
  return (
    <>
      <Button ref={button} icon aria-haspopup="dialog" aria-expanded={open} aria-label={t('nav.userMenu')} title={t('nav.userMenu')} onClick={() => setOpen(!open)}>
        <span data-user-content aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
      </Button>
      {open ? (
        <div ref={pop} role="dialog" aria-label={t('nav.userMenu')} className={account.userPopover}>
          <span className={account.userName} data-user-content>{name}</span>
          <span className={account.userRole}>{role}</span>
          <AccountControls onChangePassword={() => { setOpen(false); onChangePassword(); }} />
        </div>
      ) : null}
    </>
  );
}

function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const auth = useAuth();
  const toast = useToast();
  return (
    <Dialog title={t('nav.changePasswordTitle')} onClose={onClose} actions={<Button onClick={onClose}>{t('nav.cancel')}</Button>}>
      <NewPasswordForm
        submitLabel={t('nav.changePassword')}
        onSave={async (password) => {
          await auth?.changePassword(password);
          toast(t('nav.passwordChanged'));
          onClose();
        }}
      />
    </Dialog>
  );
}

function CreateFlowDialog({ admin, onClose }: { admin: boolean; onClose: () => void }) {
  const store = useStore();
  const navigate = useNavigate();
  const t = useT();
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'personal' | 'shared'>('personal');
  const [validFrom, setValidFrom] = useState(todayIso());
  const [error, setError] = useState<{ what: string; next: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (): Promise<void> => {
    if (!name.trim()) {
      setError({ what: t('flows.createDialog.emptyName'), next: t('flows.createDialog.emptyNameNext') });
      return;
    }
    setBusy(true);
    try {
      const flow = await store.createFlow({ name, scope });
      if (validFrom !== todayIso()) await store.saveFlowVersion(flow.id, 1, { validFrom });
      navigate(`/flows/${flow.id}/versions/1`);
      onClose();
    } catch (e) {
      setError({ what: t('flows.createDialog.failed'), next: errorText(e) });
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={t('flows.createDialog.title')}
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>{t('flows.createDialog.cancel')}</Button>
          <Button variant="primary" busy={busy} onClick={() => void create()}>
            {t('flows.createDialog.create')}
          </Button>
        </>
      }
    >
      <form
        className={styles.dialogForm}
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <Field label={t('flows.createDialog.name')} placeholder={t('flows.createDialog.namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
        <DatePicker label={t('builder.validFrom')} value={validFrom} onChange={setValidFrom} width={200} />
        {admin ? (
          <Dropdown
            label={t('flows.createDialog.scope')}
            options={[
              { value: 'personal', label: t('flows.createDialog.personal') },
              { value: 'shared', label: t('flows.createDialog.shared') },
            ]}
            value={scope}
            onChange={(v) => setScope(v as 'personal' | 'shared')}
            width="100%"
          />
        ) : null}
        {error ? <ErrorState what={error.what} next={error.next} /> : null}
      </form>
    </Dialog>
  );
}

/** The frame of every screen except the builder: sidebar 232 px and the main column (32 px 40 px, 24 px between blocks). */
export function Shell() {
  const t = useT();
  const user = useLoad((s) => s.currentUser());
  const [creating, setCreating] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const { collapsed, toggle } = usePanel('sidebar');
  const navRef = useRef<HTMLElement>(null);
  const me = user.data;
  // The open notices of linked tables: a dot on "Reference tables", for an admin only (the store gives anyone else an empty list).
  const notices = useLoad((s) => s.listRefLinkNotices());
  useEffect(() => onRefNoticesChanged(notices.reload), [notices.reload]);
  const open = me?.role === 'admin' ? (notices.data?.length ?? 0) : 0;
  const attention = open > 0 ? t('nav.refTablesAttention', { n: open, nText: open.toLocaleString('en-US') }) : undefined;
  const roleLabel = me ? t(me.role === 'admin' ? 'nav.role.admin' : 'nav.role.user') : '';
  return (
    <ToastProvider>
    <div className={styles.frame}>
      <nav ref={navRef} id="sidebar-body" aria-label={t('nav.label')} className={`${panelStyles.panel} ${side.nav} ${collapsed ? side.navRail : ''}`}>
        <span className={side.fill} aria-hidden="true" />
        <div className={side.toggle}>
          <PanelToggle panel="sidebar" collapsed={collapsed} onToggle={toggle} controls="sidebar-body" />
        </div>
        <div className={side.navScroll}>
        {collapsed ? (
          <>
            <div className={side.railTop} />
            <Button variant="primary" icon aria-label={t('nav.createFlow')} title={t('nav.createFlow')} onClick={() => setCreating(true)}>
              <Icon name="plus" size={20} />
            </Button>
            <NavGroup>
              <RailLink to="/flows" icon="workflow" label={t('nav.flows')} />
              <RailLink to="/reference-tables" icon="file-spreadsheet" label={t('nav.refTables')} attention={attention} />
              {me?.role === 'admin' ? <RailLink to="/admin" icon="shield" label={t('nav.admin')} /> : null}
            </NavGroup>
            {me ? (
              <div className={account.railUser}>
                <UserMenu name={me.name} role={roleLabel} onChangePassword={() => setChangingPassword(true)} />
              </div>
            ) : null}
          </>
        ) : (
          <>
            <Wordmark className={styles.brandGap}>{t('app.brand')}</Wordmark>
            <div className={styles.create}>
              <Button variant="primary" onClick={() => setCreating(true)}>
                {t('nav.createFlow')}
              </Button>
            </div>
            <NavGroup>
              <NavItem to="/flows" icon="workflow">
                {t('nav.flows')}
              </NavItem>
              <NavItem to="/reference-tables" icon="file-spreadsheet" attention={attention}>
                {t('nav.refTables')}
              </NavItem>
              {me?.role === 'admin' ? (
                <NavItem to="/admin" icon="shield">
                  {t('nav.admin')}
                </NavItem>
              ) : null}
            </NavGroup>
            {me ? (
              <div className={account.user}>
                <span className={account.userName} data-user-content>{me.name}</span>
                <span className={account.userRole}>{roleLabel}</span>
                <AccountControls onChangePassword={() => setChangingPassword(true)} />
              </div>
            ) : null}
          </>
        )}
        </div>
      </nav>
      <main className={styles.main}>
        <Outlet context={{ openCreateFlow: () => setCreating(true) } satisfies ShellContext} />
      </main>
      {changingPassword ? <ChangePasswordDialog onClose={() => setChangingPassword(false)} /> : null}
      {creating ? <CreateFlowDialog admin={me?.role === 'admin'} onClose={() => setCreating(false)} /> : null}
    </div>
    </ToastProvider>
  );
}
