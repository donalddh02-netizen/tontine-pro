// TontinePro — interactions de la version statique
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var menuBtn = document.querySelector('header button[aria-label="Menu"]');
    var nav = document.querySelector('header nav');
    if (menuBtn && nav) {
      var panel = document.createElement('div');
      panel.id = 'mobile-menu';
      panel.style.display = 'none';
      panel.className = 'md:hidden border-t border-border bg-background px-4 py-3';
      var links = [
        ['/', 'Accueil'], ['/tarifs', 'Tarifs'], ['/a-propos', 'À propos'],
        ['/faq', 'FAQ'], ['/contact', 'Contact']
      ];
      var html = '';
      links.forEach(function (l) {
        html += '<a class="block px-3 py-2 rounded-lg text-sm font-medium text-foreground hover:bg-muted" href="' + l[0] + '">' + l[1] + '</a>';
      });
      html += '<div style="display:flex;gap:8px;margin-top:8px;">' +
        '<a style="flex:1" href="https://tontine-pro.base44.app/login?returnTo=/app"><button class="w-full inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-transparent hover:bg-accent px-4 py-2 h-10" style="width:100%">Se connecter</button></a>' +
        '<a style="flex:1" href="https://tontine-pro.base44.app/register?returnTo=/app"><button class="w-full inline-flex items-center justify-center rounded-md text-sm font-medium gradient-primary text-white px-4 py-2 h-10" style="width:100%">Créer ma tontine</button></a>' +
        '</div>';
      panel.innerHTML = html;
      nav.parentNode.parentNode.parentNode.appendChild(panel);
      menuBtn.addEventListener('click', function () {
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
      });
    }

    // Formulaire de contact -> e-mail
    var form = document.querySelector('form');
    if (form && document.querySelector('#message')) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = (document.querySelector('#name') || {}).value || '';
        var m = (document.querySelector('#email') || {}).value || '';
        var t = (document.querySelector('#message') || {}).value || '';
        var body = 'Nom : ' + n + '\nEmail : ' + m + '\n\n' + t;
        window.location.href = 'mailto:contact@tontinepro.com?subject=' +
          encodeURIComponent('Message depuis le site TontinePro') +
          '&body=' + encodeURIComponent(body);
      });
    }

    // FAQ : accordéon
    var triggers = document.querySelectorAll('[data-orientation="vertical"] > h3 > button');
    triggers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = btn.closest('[data-state]');
        var content = document.getElementById(btn.getAttribute('aria-controls'));
        var open = item.getAttribute('data-state') === 'open';
        item.setAttribute('data-state', open ? 'closed' : 'open');
        btn.setAttribute('data-state', open ? 'closed' : 'open');
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        if (content) {
          content.setAttribute('data-state', open ? 'closed' : 'open');
          content.style.display = open ? 'none' : 'block';
          content.style.paddingBottom = open ? '0' : '16px';
        }
      });
    });
  });
})();
