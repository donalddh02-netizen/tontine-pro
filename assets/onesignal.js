// TontinePro — notifications push OneSignal
window.OneSignalDeferred = window.OneSignalDeferred || [];
OneSignalDeferred.push(async function (OneSignal) {
  try {
    await OneSignal.init({
      appId: 'c8046676-2324-462d-9549-db24de05c346',
      allowLocalhostAsSecureOrigin: true,
      notifyButton: { enable: false }
    });
    // Propose l'abonnement une seule fois par appareil.
    var deja = false;
    try { deja = localStorage.getItem('tp_push_demande') === '1'; } catch (e) {}
    if (!deja) {
      try { localStorage.setItem('tp_push_demande', '1'); } catch (e) {}
      setTimeout(function () { try { OneSignal.Slidedown.promptPush(); } catch (e) {} }, 2500);
    }
    window.TP_ONESIGNAL = OneSignal;
  } catch (e) {}
});
