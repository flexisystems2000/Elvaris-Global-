(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  let pendingPhoto = null;
  let previewUrl = '';
  let currentAvatarUrl = '';
  let profileRow = null;
  let initPromise = null;
  let profileSaving = false;
  let loginSaving = false;

  function notify(message) {
    if (typeof window.toast === 'function') {
      window.toast(message);
      return;
    }
    const node = $('#toast');
    if (node) {
      node.textContent = message;
      node.classList.add('show');
      window.setTimeout(() => node.classList.remove('show'), 3200);
    } else {
      window.alert(message);
    }
  }

  function errorText(error) {
    return [error?.message, error?.code ? 'Code: ' + error.code : '', error?.details, error?.hint]
      .filter(Boolean).join(' | ') || 'Please try again.';
  }

  function setBusy(button, busy, busyText, normalText) {
    if (!button) return;
    button.disabled = busy;
    button.setAttribute('aria-busy', String(busy));
    button.textContent = busy ? busyText : normalText;
    button.classList.toggle('is-saving', busy);
  }

  function updateAvatar(url) {
    const preview = $('#settingsAvatarPreview');
    const nav = $('#avatar');
    if (preview && url) preview.src = url;
    if (nav && url) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = url;
      image.style.cssText = 'width:40px;height:40px;border-radius:50%;object-fit:cover';
      nav.replaceChildren(image);
    }
  }

  function readLocalProfile() {
    try { return JSON.parse(localStorage.getItem('eg_profile_v1') || '{}') || {}; }
    catch (_) { return {}; }
  }

  function writeLocalProfile(next) {
    try { localStorage.setItem('eg_profile_v1', JSON.stringify(next)); }
    catch (error) { console.warn('Settings local cache could not be updated:', error); }
  }

  async function requireSession() {
    const client = window.supabaseClient;
    if (!client?.auth) throw new Error('The secure account service is still loading. Refresh the page and try again.');
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data?.session?.user?.id) throw new Error('Your sign-in session has expired. Sign in again.');
    return data.session;
  }

  async function bridgeSession(session, force = false) {
    if (typeof window.egBridgeSession === 'function') {
      await window.egBridgeSession(session, force);
    }
  }

  async function initialise() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const session = await requireSession();
      const user = session.user;
      const local = readLocalProfile();
      const { data, error } = await window.supabaseClient
        .from('eg_profiles')
        .select('id,full_name,username,country,email,avatar_url')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;

      profileRow = data || null;
      const fallbackName = String(user.email || '').split('@')[0] || 'Investor';
      const username = data?.username || user.user_metadata?.username || local.username || fallbackName;
      const country = data?.country || user.user_metadata?.country || local.country || 'Nigeria';
      const email = user.email || data?.email || '';
      currentAvatarUrl = data?.avatar_url || local.avatarUrl || local.avatar || '';

      const usernameInput = $('#settingsUsername');
      const countryInput = $('#settingsCountry');
      const emailInput = $('#settingsEmail');
      const displayName = $('#settingsDisplayName');

      if (usernameInput) usernameInput.value = username;
      if (countryInput) {
        if (!countryInput.options.length && Array.isArray(window.EG_COUNTRIES)) {
          window.EG_COUNTRIES.forEach(([name]) => countryInput.add(new Option(name, name)));
        }
        if (country && ![...countryInput.options].some(option => option.value === country)) {
          countryInput.add(new Option(country, country));
        }
        countryInput.value = country;
      }
      if (emailInput) emailInput.value = email;
      if (displayName) displayName.textContent = username || 'Investor';

      if (currentAvatarUrl) updateAvatar(currentAvatarUrl);
      else {
        const preview = $('#settingsAvatarPreview');
        if (preview && !preview.getAttribute('src')) {
          preview.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="50" fill="#183b60"/><circle cx="50" cy="37" r="18" fill="#9bc8ed"/><path d="M17 94c3-22 15-33 33-33s30 11 33 33" fill="#9bc8ed"/></svg>');
        }
      }
      writeLocalProfile({ ...local, username, country, email, avatarUrl: currentAvatarUrl });
    })();
    try { await initPromise; }
    finally { initPromise = null; }
  }

  function selectPhoto(file) {
    if (!file) return;
    const type = String(file.type || '').toLowerCase();
    if (!allowedTypes.has(type)) {
      notify('This image format is not supported. Choose a JPG, PNG, WEBP or GIF image.');
      return;
    }
    if (!file.size || file.size > 5 * 1024 * 1024) {
      notify('Choose an image that is larger than 0 bytes and no more than 5 MB.');
      return;
    }
    pendingPhoto = file;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    updateAvatar(previewUrl);
    notify('Photo selected. Tap Save profile changes to upload it.');
  }

  async function saveProfile() {
    if (profileSaving) return;
    const button = $('#saveProfile');
    const username = String($('#settingsUsername')?.value || '').trim();
    const country = String($('#settingsCountry')?.value || '').trim();
    if (!username) {
      notify('Enter a username first.');
      $('#settingsUsername')?.focus();
      return;
    }
    if (username.length > 32) {
      notify('Your username must be 32 characters or fewer.');
      return;
    }

    profileSaving = true;
    const normalText = button?.textContent || 'Save profile changes';
    setBusy(button, true, 'Saving…', normalText);
    let uploadedPath = '';
    let stage = 'checking your sign-in session';

    try {
      const session = await requireSession();
      await bridgeSession(session);
      let avatarUrl = currentAvatarUrl;

      if (pendingPhoto) {
        stage = 'uploading your selected photo';
        const extension = pendingPhoto.type === 'image/png' ? 'png'
          : pendingPhoto.type === 'image/webp' ? 'webp'
          : pendingPhoto.type === 'image/gif' ? 'gif' : 'jpg';
        uploadedPath = session.user.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 10) + '.' + extension;
        const { error: uploadError } = await window.supabaseClient.storage
          .from('profile-photos')
          .upload(uploadedPath, pendingPhoto, {
            upsert: false,
            contentType: pendingPhoto.type,
            cacheControl: '3600'
          });
        if (uploadError) throw uploadError;
        const { data: publicData } = window.supabaseClient.storage.from('profile-photos').getPublicUrl(uploadedPath);
        avatarUrl = publicData?.publicUrl || '';
        if (!avatarUrl) throw new Error('The photo uploaded, but its public URL could not be created.');
      }

      stage = 'saving your profile details';
      const patch = {
        username,
        country: country || null,
        email: session.user.email || null,
        avatar_url: avatarUrl || null
      };
      const { data: updated, error: updateError } = await window.supabaseClient
        .from('eg_profiles')
        .update(patch)
        .eq('id', session.user.id)
        .select('id,full_name,username,country,email,avatar_url')
        .maybeSingle();
      if (updateError) throw updateError;

      let saved = updated;
      if (!saved) {
        stage = 'creating your missing profile record';
        const { data: inserted, error: insertError } = await window.supabaseClient
          .from('eg_profiles')
          .insert({ id: session.user.id, ...patch })
          .select('id,full_name,username,country,email,avatar_url')
          .single();
        if (insertError) throw insertError;
        saved = inserted;
      }

      profileRow = saved;
      currentAvatarUrl = saved.avatar_url || '';
      pendingPhoto = null;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = '';
      updateAvatar(currentAvatarUrl);
      writeLocalProfile({ ...readLocalProfile(), username: saved.username || username, country: saved.country || country, email: session.user.email || '', avatarUrl: currentAvatarUrl });
      const displayName = $('#settingsDisplayName');
      if (displayName) displayName.textContent = saved.username || username;
      if (typeof window.syncWelcomeName === 'function') window.syncWelcomeName();
      setBusy(button, false, 'Saving…', 'Saved ✓');
      notify('Your profile changes have been saved.');
      window.setTimeout(() => { if (button) button.textContent = 'Save profile changes'; }, 1800);
    } catch (error) {
      if (uploadedPath) {
        try { await window.supabaseClient.storage.from('profile-photos').remove([uploadedPath]); }
        catch (cleanupError) { console.warn('Profile photo cleanup failed:', cleanupError); }
      }
      console.error('Settings profile save failed at ' + stage + ':', error);
      setBusy(button, false, 'Saving…', normalText);
      notify('Profile could not be saved while ' + stage + ': ' + errorText(error));
    } finally {
      profileSaving = false;
    }
  }

  async function saveLogin() {
    if (loginSaving) return;
    const button = $('#saveLogin');
    const requestedEmail = String($('#settingsEmail')?.value || '').trim().toLowerCase();
    const currentPassword = String($('#settingsCurrentPassword')?.value || '');
    const newPassword = String($('#settingsNewPassword')?.value || '');
    const confirmPassword = String($('#settingsConfirmPassword')?.value || '');
    if (requestedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail)) {
      notify('Enter a valid email address.');
      $('#settingsEmail')?.focus();
      return;
    }
    if (newPassword && newPassword.length < 8) {
      notify('Your new password must contain at least 8 characters.');
      $('#settingsNewPassword')?.focus();
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      notify('Your new password and confirmation do not match.');
      $('#settingsConfirmPassword')?.focus();
      return;
    }

    loginSaving = true;
    const normalText = button?.textContent || 'Save login changes';
    setBusy(button, true, 'Updating…', normalText);
    let stage = 'checking your sign-in session';

    try {
      let session = await requireSession();
      const authEmail = String(session.user.email || '').trim().toLowerCase();
      if (!authEmail) throw new Error('Your current account email could not be verified. Sign in again.');
      const emailChanged = !!requestedEmail && requestedEmail !== authEmail;
      if (!emailChanged && !newPassword) {
        notify('There are no login changes to save.');
        return;
      }
      if (!currentPassword) throw new Error('Enter your current password to authorise this change.');

      stage = 'verifying your current password';
      const { data: verified, error: verifyError } = await window.supabaseClient.auth.signInWithPassword({
        email: authEmail,
        password: currentPassword
      });
      if (verifyError) throw new Error('Current password verification failed: ' + verifyError.message);
      if (!verified?.user?.id || verified.user.id !== session.user.id) {
        throw new Error('The account identity changed during verification. Sign in again.');
      }
      session = verified.session || session;

      const attributes = {};
      if (emailChanged) attributes.email = requestedEmail;
      if (newPassword) attributes.password = newPassword;
      stage = 'updating your authentication details';
      const { data: updated, error: updateError } = await window.supabaseClient.auth.updateUser(attributes);
      if (updateError) throw updateError;
      if (updated?.user?.id && updated.user.id !== session.user.id) {
        throw new Error('The authentication service returned a different account. Sign in again.');
      }

      stage = 'synchronising your website session';
      const { data: latest, error: latestError } = await window.supabaseClient.auth.getSession();
      if (latestError) throw latestError;
      if (latest?.session) await bridgeSession(latest.session, true);

      const returnedEmail = String(updated?.user?.email || authEmail).trim().toLowerCase();
      const emailPending = emailChanged && returnedEmail !== requestedEmail;
      if (!emailPending) {
        const local = readLocalProfile();
        writeLocalProfile({ ...local, email: returnedEmail });
        if ($('#settingsEmail')) $('#settingsEmail').value = returnedEmail;
      }
      ['settingsCurrentPassword', 'settingsNewPassword', 'settingsConfirmPassword'].forEach(id => {
        const field = $('#' + id);
        if (field) field.value = '';
      });
      setBusy(button, false, 'Updating…', 'Updated ✓');
      notify(emailPending
        ? 'Your email change is pending. Open the confirmation link sent to the new email address.'
        : 'Your login details have been updated securely.');
      window.setTimeout(() => { if (button) button.textContent = 'Save login changes'; }, 2200);
    } catch (error) {
      console.error('Settings login update failed at ' + stage + ':', error);
      setBusy(button, false, 'Updating…', normalText);
      notify('Login details could not be updated while ' + stage + ': ' + errorText(error));
    } finally {
      loginSaving = false;
    }
  }

  document.addEventListener('change', event => {
    const target = event.target;
    if (target?.id === 'galleryPhoto' || target?.id === 'cameraPhoto') {
      selectPhoto(target.files?.[0]);
    }
  });

  document.addEventListener('click', event => {
    const target = event.target?.closest?.('#saveProfile, #saveLogin');
    if (!target) return;
    event.preventDefault();
    if (target.id === 'saveProfile') saveProfile();
    if (target.id === 'saveLogin') saveLogin();
  });

  window.egInitSettingsPage = () => initialise().catch(error => {
    console.error('Settings initialisation failed:', error);
    notify('Settings could not load your saved account details: ' + errorText(error));
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (location.pathname.replace(/\/+$/, '') === '/settings') window.egInitSettingsPage();
    }, { once: true });
  } else if (location.pathname.replace(/\/+$/, '') === '/settings') {
    window.egInitSettingsPage();
  }
})();