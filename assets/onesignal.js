// TontinePro — notifications push OneSignal
window.OneSignalDeferred = window.OneSignalDeferred || [];
OneSignalDeferred.push(async function (OneSignal) {
  try {
    await OneSignal.init({
      appId: 'c8046676-2324-462d-9549-db24de05c346',
      allowLocalhostAsSecureOrigin: true,
      notifyButton: { enable: false }
    });
    window.TP_ONESIGNAL = OneSignal;

    function autorise() {
      try { return OneSignal.Notifications.permission === true; } catch (e) { return false; }
    }

    // Relance la demande toutes les heures tant que l'autorisation n'est pas accordée.
    function proposer() {
      if (autorise()) return;
      var dernier = 0;
      try { dernier = parseInt(localStorage.getItem('tp_push_relance') || '0', 10) || 0; } catch (e) {}
      if (Date.now() - dernier < 3600000) return;
      try { localStorage.setItem('tp_push_relance', String(Date.now())); } catch (e) {}
      try { OneSignal.Slidedown.promptPush(); } catch (e) {}
    }

    setTimeout(proposer, 2500);
    setInterval(proposer, 3600000);
  } catch (e) {}
});
