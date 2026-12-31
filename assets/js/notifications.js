(function () {
  'use strict';

  const client = window.supabaseClient;
  const overlay = document.getElementById('notificationOverlay');
  const list = document.getElementById('notificationList');
  const headerButton = document.getElementById('notifyBtn');
  const navButton = document.getElementById('egNotificationsNav');
  const markAllButton = document.getElementById('markAllRead');
  const unreadBadge = document.getElementById('egNavUnread');
  const dot = document.querySelector('.notify-dot');

  if (!client || !overlay || !list) return;
  list.setAttribute('aria-live', 'polite');

  let activeUserId = null;
  let activeIsAdmin = false;
  let refreshInProgress = false;
  let refreshTimer = null;

  function setUnreadCount(count) {
    const unread = Math.max(0, Number(count) || 0);
    if (unreadBadge) {
      unreadBadge.textContent = unread > 99 ? '99+' : String(unread);
      unreadBadge.hidden = unread === 0;
    }
    if (dot) dot.classList.toggle('has-unread', unread > 0);
    if (headerButton) {
      headerButton.setAttribute('aria-label', unread
        ? 'Notifications, ' + unread + ' unread'
        : 'Notifications');
      headerButton.title = unread ? unread + ' unread notifications' : 'Notifications';
    }
  }

  function showMessage(title, message, icon) {
    const empty = document.createElement('div');
    empty.className = 'notification-empty';
    const symbol = document.createElement('span');
    symbol.className = 'notification-empty-icon';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = icon || '✓';
    const heading = document.createElement('strong');
    heading.textContent = title;
    const detail = document.createElement('p');
    detail.textContent = message;
    empty.append(symbol, heading, detail);
    list.replaceChildren(empty);
    setUnreadCount(0);
    if (markAllButton) markAllButton.hidden = true;
  }

  function safeActionUrl(value) {
    if (!value || typeof value !== 'string') return null;
    try {
      const url = new URL(value, window.location.href);
      if (url.origin !== window.location.origin) return null;
      return url.href;
    } catch (_) {
      return null;
    }
  }

  function formatDate(value) {
    if (!value) return 'Just now';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }

  async function renderNotifications(rows) {
    const unread = rows.filter(row => !row.read_at && (row.user_id === activeUserId || (activeIsAdmin && row.is_admin_notice))).length;
    setUnreadCount(unread);
    if (markAllButton) markAllButton.hidden = unread === 0;
    if (typeof window.egRenderServerFragment !== 'function') {
      showMessage('Notifications unavailable', 'The server renderer is still loading. Please refresh.', '!');
      return;
    }
    const html = await window.egRenderServerFragment('notifications', {rows, userId: activeUserId, isAdmin: activeIsAdmin});
    list.innerHTML = html;
  }

  async function getUser() {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    const session = data?.session;
    if (!session?.user) { activeUserId = null; return null; }
    activeUserId = session.user.id;
    if (typeof window.egBridgeSession !== 'function') throw new Error('Secure account session is still starting. Please retry in a moment.');
    await window.egBridgeSession(session);
    const {data: profile, error: profileError} = await client.from('eg_profiles').select('role').eq('id', session.user.id).maybeSingle();
    if (profileError) throw profileError;
    activeIsAdmin = ['admin','administrator','super_admin','owner'].includes(String(profile?.role || '').toLowerCase());
    return session;
  }

  async function loadNotifications() {
    if (refreshInProgress) return;
    refreshInProgress = true;
    try {
      const user = await getUser();
      if (!user) {
        showMessage('Sign in to continue', 'Your account notifications will appear here after you sign in.', 'i');
        return;
      }
      const url='/api/data?table=eg_notifications&query='+encodeURIComponent('select=id,user_id,title,message,action_url,read_at,created_at,is_admin_notice&order=created_at.desc&limit=100');
      let response = await fetch(url, {credentials:'same-origin',headers:{'Accept':'application/json'}});
      let payload = await response.json().catch(() => ({}));
      if (response.status===401) {
        await window.egBridgeSession(user,true);
        response = await fetch(url, {credentials:'same-origin',headers:{'Accept':'application/json'}});
        payload = await response.json().catch(() => ({}));
      }
      if (!response.ok) throw new Error(payload.error || 'Could not load notifications.');
      await renderNotifications(Array.isArray(payload.data) ? payload.data : []);
    } catch (error) {
      if (activeUserId) console.error('Could not load account notifications:', error);
      showMessage('Notifications unavailable', error?.message || 'Please refresh and try again.', '!');
    } finally {
      refreshInProgress = false;
    }
  }

  async function markOneRead(id, button) {
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving…';
    }
    try {
      let query = client.from('eg_notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
      query = activeIsAdmin ? query.eq('is_admin_notice', true).is('user_id', null) : query.eq('user_id', activeUserId);
      const { error } = await query;
      if (error) throw error;
      await loadNotifications();
    } catch (error) {
      console.error('Could not mark notification as read:', error);
      if (button) {
        button.disabled = false;
        button.textContent = 'Try again';
      }
      window.alert('Could not update this notification. Please try again.');
    }
  }

  async function markAllRead() {
    if (!activeUserId) {
      try { await getUser(); } catch (error) {
        window.alert(error?.message || 'Please sign in first.');
        return;
      }
    }
    if (markAllButton) {
      markAllButton.disabled = true;
      markAllButton.textContent = 'Saving…';
    }
    try {
      let query = client.from('eg_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      query = activeIsAdmin ? query.eq('is_admin_notice', true).is('user_id', null) : query.eq('user_id', activeUserId);
      const { error } = await query;
      if (error) throw error;
      await loadNotifications();
    } catch (error) {
      console.error('Could not mark all notifications as read:', error);
      window.alert('Could not mark notifications as read. Please try again.');
    } finally {
      if (markAllButton) {
        markAllButton.disabled = false;
        markAllButton.textContent = 'Mark All as Read';
      }
    }
  }

  function openPanel(event) {
    if (event) event.preventDefault();
    if (typeof window.openNotifications === 'function') {
      window.openNotifications();
    } else {
      overlay.hidden = false;
      overlay.classList.add('show');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.classList.add('notifications-open');
    }
    loadNotifications();
    if (navButton) {
      document.getElementById('layout')?.classList.remove('sidebar-on');
      document.getElementById('menuBtn')?.classList.remove('menu-open');
      document.getElementById('overlay')?.classList.remove('show');
    }
  }

  list.addEventListener('click', event => {
    const detailsButton = event.target.closest('[data-notification-details]');
    if (detailsButton) {
      event.preventDefault();
      const item = detailsButton.closest('.notification-item');
      const message = item?.querySelector('.eg-notification-message');
      if (!message) return;
      const expanded = detailsButton.getAttribute('aria-expanded') === 'true';
      message.hidden = expanded;
      detailsButton.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      detailsButton.textContent = expanded ? 'View details' : 'Hide details';
      return;
    }
    const button = event.target.closest('[data-read-id]');
    if (!button) return;
    event.preventDefault();
    markOneRead(button.dataset.readId, button);
  });

  headerButton?.addEventListener('click', () => loadNotifications());
  navButton?.addEventListener('click', openPanel);
  markAllButton?.addEventListener('click', markAllRead);

  client.auth.onAuthStateChange((_event, session) => {
    activeUserId = session?.user?.id || null;
    activeIsAdmin = false;
    setUnreadCount(0);
    window.setTimeout(() => {
      if (session?.user) loadNotifications();
      else showMessage('Sign in to continue', 'Your account notifications will appear here after you sign in.', 'i');
    }, 0);
  });

  loadNotifications();
  refreshTimer = window.setInterval(() => {
    if (!document.hidden && activeUserId) loadNotifications();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && activeUserId) loadNotifications();
  });
  window.addEventListener('beforeunload', () => {
    if (refreshTimer) window.clearInterval(refreshTimer);
  });
})();