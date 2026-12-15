'use strict';
    const nexusAppGiftCollection = () => nexusPrivateCollection('app_gifts');
    const nexusAppBackupsCollection = () => collection(db, 'artifacts', appId, 'users', currentUser.uid, 'app_backups');
    const nexusAppBackupRef = (id) => doc(db, 'artifacts', appId, 'users', currentUser.uid, 'app_backups', String(id));
    const nexusDefaultCode = (projectName = 'Nexus Project') => {
      const select = document.getElementById('studio-new-project-template');
      const templateId = (select && select.value) || 'starter';
      if (window.NexusStudioPro && window.NexusStudioPro.templateCode) return window.NexusStudioPro.templateCode(templateId, projectName);
      return '<!doctype html><html><head><meta charset="utf-8"><title>' + String(projectName).replace(/[<>&]/g, '') + '</title></head><body><h1>' + String(projectName).replace(/[<>&]/g, '') + '</h1></body></html>';
    };
