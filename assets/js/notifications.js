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

  function renderNotifications(rows) {
    list.replaceChildren();
    if (!rows.length) {
      showMessage('You’re all caught up', 'New account updates will appear here.');
      return;
    }

    const unread = rows.filter(row => !row.read_at && row.user_id === activeUserId).length;
    setUnreadCount(unread);
    if (markAllButton) markAllButton.hidden = unread === 0;

    rows.forEach(row => {
      const item = document.createElement('article');
      item.className = 'notification-item' + (row.read_at ? ' read' : ' unread');
      item.dataset.notificationId = row.id;

      const headingRow = document.createElement('div');
      headingRow.className = 'eg-notification-row';

      const heading = document.createElement('h3');
      heading.className = 'eg-notification-title';
      heading.textContent = row.title || 'Account update';

      const status = document.createElement('span');
      status.className = 'eg-notification-status';
      status.textContent = row.is_admin_notice && !row.user_id ? 'Admin notice' : (row.read_at ? 'Read' : 'New');
      headingRow.append(heading, status);

      const message = document.createElement('p');
      message.className = 'eg-notification-message';
      message.textContent = row.message || '';

      const footer = document.createElement('div');
      footer.className = 'eg-notification-footer';
      const time = document.createElement('time');
      time.dateTime = row.created_at || '';
      time.textContent = formatDate(row.created_at);
      footer.append(time);

      const actionUrl = safeActionUrl(row.action_url);
      if (actionUrl) {
        const action = document.createElement('a');
        action.className = 'eg-notification-link';
        action.href = actionUrl;
        action.textContent = 'View details';
        footer.append(action);
      }

      if (!row.read_at && row.user_id === activeUserId) {
        const readButton = document.createElement('button');
        readButton.type = 'button';
        readButton.className = 'eg-notification-read';
        readButton.textContent = 'Mark as read';
        readButton.addEventListener('click', () => markOneRead(row.id, readButton));
        footer.append(readButton);
      }

      item.append(headingRow, message, footer);
      list.append(item);
    });
  }

  async function getUser() {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error('Sign in to view your account notifications.');
    activeUserId = data.user.id;
    return data.user;
  }

  async function loadNotifications() {
    if (refreshInProgress) return;
    refreshInProgress = true;
    try {
      await getUser();
      const { data, error } = await client
        .from('eg_notifications')
        .select('id,user_id,title,message,action_url,read_at,created_at,is_admin_notice')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      renderNotifications(data || []);
    } catch (error) {
      console.error('Could not load account notifications:', error);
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
      const { error } = await client
        .from('eg_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', activeUserId)
        .is('read_at', null);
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
      const { error } = await client
        .from('eg_notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', activeUserId)
        .is('read_at', null);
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

  headerButton?.addEventListener('click', () => loadNotifications());
  navButton?.addEventListener('click', openPanel);
  markAllButton?.addEventListener('click', markAllRead);

  client.auth.onAuthStateChange((_event, session) => {
    activeUserId = session?.user?.id || null;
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