'use strict';
    window.updateInboxBookmark = () => {
      const btn = document.getElementById('inbox-bookmark');
      const badge = document.getElementById('unread-badge');
      const unreadCount = userMessages.filter(m => !m.read).length;
      
      if (userMessages.length > 0) {
        btn.classList.remove('hidden');
        btn.classList.add('flex');
        if (unreadCount > 0) {
          badge.classList.remove('hidden');
          badge.classList.add('flex');
          badge.textContent = unreadCount;
        } else {
          badge.classList.add('hidden');
          badge.classList.remove('flex');
        }
      } else {
        btn.classList.add('hidden');
        btn.classList.remove('flex');
      }
    };

    window.toggleDesktopMode = () => {
      window.closeModal('theme-modal');
      window.isLauncherMenuOpen = false;
      const launcherMenu = document.getElementById('quick-launcher-menu');
      if (launcherMenu) { launcherMenu.classList.add('hidden'); launcherMenu.classList.remove('flex'); }
      const shell = document.getElementById('nexus-os-shell');
      if (!shell) return;
      if (!shell.classList.contains('hidden')) { window.nexusOsCloseShell(); return; }
      shell.classList.remove('hidden');
      shell.setAttribute('aria-hidden', 'false');
      document.body.classList.add('nexus-os-open');
      window.nexusOsRefreshDesktopWidgets();
      window.nexusOsRenderInstalledShortcuts?.();
      window.nexusOsUpdateClock();
      window.showToast('Nexus OS', 'Desktop ready. Install apps from the Store to add desktop shortcuts.', 'ph-desktop', 'indigo');
    };

    window.toggleInboxPanel = () => {
      isInboxOpen = !isInboxOpen;
      const panel = document.getElementById('inbox-panel');
      const overlay = document.getElementById('inbox-overlay');
      
      if (isInboxOpen) {
        panel.classList.remove('translate-x-full');
        overlay.classList.remove('hidden');
        setTimeout(() => overlay.classList.remove('opacity-0'), 10);
        renderInboxFeed();
      } else {
        panel.classList.add('translate-x-full');
        overlay.classList.add('opacity-0');
        setTimeout(() => overlay.classList.add('hidden'), 300);
      }
    };

    window.markMessageRead = async (msgId) => {
      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'user_messages', msgId), { read: true });
      } catch (err) { console.error("Error marking read", err); }
    };

    window.replyToMessage = (recipientId, recipientName) => {
      showPromptModal(
        `Reply to ${recipientName}`,
        `Send a direct message back.`,
        `Type reply here...`,
        `Send Reply`,
        `bg-pink-600 hover:bg-pink-500 shadow-pink-500/30`,
        async (val, modalId) => {
          if (!val) { document.getElementById(modalId).remove(); return; }
          try {
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), {
              recipientId: recipientId,
              text: val,
              timestamp: Date.now(),
              read: false,
              sender: currentUser.customDisplayName || 'User',
              senderId: currentUser.uid
            });
            logActivity('COMMUNICATION', 'Sent Reply', `Replied to ${recipientName}`);
            document.getElementById(modalId).remove();
          } catch(e) { console.error(e); document.getElementById(`confirm-btn-${modalId}`).innerHTML = 'Error'; }
        }
      );
    };

    window.renderInboxFeed = () => {
      const container = document.getElementById('inbox-feed-container');
      if (!userMessages.length) {
        container.innerHTML = `
          <div class="text-center text-slate-500 py-16 flex flex-col items-center gap-4">
            <div class="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
              <i class="ph ph-envelope-simple text-3xl"></i>
            </div>
            <p class="font-medium">Your inbox is empty.</p>
          </div>
        `;
        return;
      }
      container.innerHTML = userMessages.map(m => `
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border ${m.read ? 'border-slate-100 dark:border-slate-800 opacity-70' : 'border-pink-200 dark:border-pink-900/50 ring-2 ring-pink-500/20'} relative transition-all">
          <div class="flex items-center justify-between mb-3">
             <div class="text-[10px] font-bold uppercase tracking-widest text-slate-400">${new Date(m.timestamp).toLocaleDateString()}</div>
             ${!m.read ? `<button data-click="markMessageRead" data-arg="${m.id}" class="text-xs font-bold text-pink-500 hover:text-pink-600 bg-pink-50 hover:bg-pink-100 dark:bg-pink-900/20 dark:hover:bg-pink-900/40 px-2 py-1 rounded-md transition-colors">Mark Read</button>` : ''}
          </div>
          <div class="nx-ai-rich text-slate-800 dark:text-slate-200 font-medium leading-relaxed">${window.nexusRenderAIText(m.text)}</div>
          <div class="mt-4 pt-3 border-t border-slate-50 dark:border-slate-800/50 flex items-center justify-between">
            <span class="text-xs font-bold text-pink-500 flex items-center gap-1.5">
              <i class="${m.sender === 'Nexus AI Support' ? 'ph-fill ph-sparkle text-violet-400' : 'ph-fill ph-user-circle'}"></i> From: ${sanitizeHTML(m.sender)}
            </span>
            ${m.senderId && m.senderId !== currentUser?.uid ? `<button data-click="replyToMessage" data-arg="${m.senderId}" data-arg2="${sanitizeHTML(m.sender)}" class="text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-3 py-1.5 rounded-lg transition-colors text-slate-700 dark:text-slate-300 flex items-center gap-1.5"><i class="ph ph-arrow-u-up-left"></i> Reply</button>` : ''}
          </div>
        </div>
      `).join('');
    };

    window.toggleNewsPanel = () => {
      isNewsPanelOpen = !isNewsPanelOpen;
      const panel = document.getElementById('news-panel');
      const overlay = document.getElementById('news-overlay');
      const badge = document.getElementById('news-badge');
      
      if (isNewsPanelOpen) {
        if (badge) badge.classList.add('hidden');
        panel.classList.remove('translate-x-full');
        overlay.classList.remove('hidden');
        setTimeout(() => overlay.classList.remove('opacity-0'), 10);
        renderNewsFeed();
      } else {
        panel.classList.add('translate-x-full');
        overlay.classList.add('opacity-0');
        setTimeout(() => overlay.classList.add('hidden'), 300);
      }
    };

    window.renderNewsFeed = () => {
      const container = document.getElementById('news-feed-container');
      if (!newsItems.length) {
        container.innerHTML = `
          <div class="text-center text-slate-500 py-16 flex flex-col items-center gap-4">
            <div class="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
              <i class="ph ph-newspaper text-3xl"></i>
            </div>
            <p class="font-medium">No recent news.</p>
          </div>
        `;
        return;
      }
      container.innerHTML = newsItems.map(n => `
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 relative hover:-translate-y-0.5 transition-transform">
          <div class="text-[10px] font-bold uppercase tracking-widest text-indigo-500 mb-2">${new Date(n.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
          <p class="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">${sanitizeHTML(n.text)}</p>
          ${n.author ? `<div class="mt-4 pt-3 border-t border-slate-50 dark:border-slate-800/50 text-xs font-bold text-slate-400 flex items-center gap-1.5"><i class="ph-fill ph-user-circle"></i> ${sanitizeHTML(n.author)}</div>` : ''}
        </div>
      `).join('');
    };

    window.adminCreateNews = async (e) => {
      e.preventDefault();
      const input = document.getElementById('admin-news-input');
      const btn = document.getElementById('admin-news-submit');
      const text = input.value.trim();
      if (!text) return;

      btn.disabled = true;
      btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';

      try {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'news'), {
          text: text,
          timestamp: Date.now(),
          author: currentUser.customDisplayName || 'Admin'
        });
        
        input.value = '';
        logActivity('MODERATION', 'News Published', `Published: ${text}`);
      } catch(err) { 
        console.error(err); 
      } finally {
        btn.disabled = false;
        btn.innerHTML = 'Publish';
      }
    };

    window.renderAdminNews = () => {
      const list = document.getElementById('admin-news-list');
      if (!newsItems.length) {
        list.innerHTML = `<tr><td colspan="3" class="p-6 text-center text-slate-500">No news items found.</td></tr>`;
        return;
      }
      
      list.innerHTML = newsItems.map(n => `
        <tr class="hover:bg-slate-50 dark:bg-slate-800/20 transition-colors group">
          <td class="p-6 font-bold text-slate-900 dark:text-white max-w-sm">
            <div class="line-clamp-2">${sanitizeHTML(n.text)}</div>
          </td>
          <td class="p-6 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">${new Date(n.timestamp).toLocaleDateString()}</td>
          <td class="p-6 text-right">
            <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button data-click="adminDeleteNews" data-arg="${n.id}" class="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1.5 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5"><i class="ph ph-trash"></i> Delete</button>
            </div>
          </td>
        </tr>
      `).join('');
    };

    window.adminDeleteNews = async (id) => {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'news', id));
      } catch (err) { console.error(err); }
    };

    window.renderAdminFeedback = () => {
      const list = document.getElementById('admin-feedback-list');
      if (!feedbackItems.length) {
        list.innerHTML = `<tr><td colspan="3" class="p-6 text-center text-slate-500">No feedback submitted yet.</td></tr>`;
        return;
      }

      list.innerHTML = feedbackItems.map(f => `
        <tr class="hover:bg-slate-50 dark:bg-slate-800/20 transition-colors group">
          <td class="p-6 font-bold text-slate-900 dark:text-white whitespace-nowrap">
            <div>${sanitizeHTML(f.author)}</div>
            <div class="text-[10px] font-mono text-slate-400 mt-1">${new Date(f.timestamp).toLocaleDateString()}</div>
          </td>
          <td class="p-6 text-sm text-slate-600 dark:text-slate-300 font-medium">
            ${sanitizeHTML(f.text)}
          </td>
          <td class="p-6 text-right">
            <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button data-click="adminMessageUser" data-arg="${f.uid}" data-arg2="${sanitizeHTML(f.author)}" class="text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 px-3 py-1.5 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5"><i class="ph-fill ph-paper-plane-tilt"></i> Reply</button>
              <button data-click="adminDeleteFeedback" data-arg="${f.id}" class="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1.5 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5"><i class="ph ph-trash"></i> Dismiss</button>
            </div>
          </td>
        </tr>
      `).join('');
    };

    window.adminDeleteFeedback = async (id) => {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'feedback', id));
      } catch (err) { console.error(err); }
    };

    window.submitFeedback = async (e) => {
      e.preventDefault();
      if (!currentUser || currentUserStatus !== 'active') return;

      // Anti-spam check
      if (!checkRateLimit('submitFeedback', 10000)) return; // 10 second cooldown

      const input = document.getElementById('feedback-input');
      const btn = document.getElementById('feedback-submit-btn');
      const text = input.value.trim();
      if (!text) return;

      btn.disabled = true;
      btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Sending...';

      try {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'feedback'), {
          uid: currentUser.uid,
          author: currentUser.customDisplayName || 'User',
          text: text,
          timestamp: Date.now()
        });
        const supportRecipientId = currentUser.uid;
        logActivity('COMMUNICATION', 'Submitted Feedback', `Submitted feedback to admins.`);
        input.value = '';
        showToast('Support Request Sent', 'Nexus AI is preparing a helpful reply for your inbox.', 'ph-check-circle', 'emerald');
        window.nexusSendSupportInboxReply({
          recipientId: supportRecipientId,
          sourceType: 'support-tab',
          appTitle: 'Nexus Store',
          reportType: 'General support / feedback',
          details: text
        }).then((result) => {
          showToast(result.usedAI ? 'Nexus AI Reply' : 'Support Steps Ready', 'A helpful response has been sent to your inbox.', 'ph-envelope-simple', 'violet');
        }).catch((messageError) => {
          console.error('Could not deliver AI support reply:', messageError);
          showModal('Request Saved', 'Your support request was sent, but the inbox reply could not be delivered. Please check your inbox later.');
        });
      } catch(err) {
        console.error(err);
        showModal('Error', 'Could not send feedback.');
      } finally {
        btn.disabled = false;
        btn.innerHTML = 'Send to Support';
      }
    };
