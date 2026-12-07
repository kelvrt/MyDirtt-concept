/* Sign-in and locked data for the mockup. The document list is encrypted; only the admin and guest passwords can unlock it. */
(function () {
  const KEY = 'mockup-session';
  const b64d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const b64e = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  let vaultP = null;
  const vault = () => (vaultP = vaultP || fetch('vault.json', { cache: 'no-store' }).then((r) => r.json()));
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e2) {} } },
    clear() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {} }
  };
  async function derive(pass, salt, iter) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64d(salt), iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  const Vault = {
    session() { return store.get() || (() => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } })(); },
    async login(user, pass) {
      const v = await vault();
      const name = String(user || '').trim().toLowerCase();
      const a = v.accounts[name];
      if (!a) throw new Error('nomatch');
      let raw;
      try { raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(a.iv) }, await derive(pass, a.salt, v.iter), b64d(a.ct)); }
      catch (e) { throw new Error('nomatch'); }
      store.set({ k: b64e(raw), role: a.role, user: name });
      return a.role;
    },
    require(role) {
      const s = Vault.session();
      if (!s) { location.replace('index.html?next=' + encodeURIComponent(location.pathname.split('/').pop() || 'home.html')); return false; }
      if (role && s.role !== role) { location.replace('home.html'); return false; }
      return true;
    },
    async docs() {
      const s = Vault.session();
      if (!s) throw new Error('signed out');
      const v = await vault();
      const key = await crypto.subtle.importKey('raw', b64d(s.k), 'AES-GCM', false, ['decrypt']);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(v.data.iv) }, key, b64d(v.data.ct));
      const d = JSON.parse(new TextDecoder().decode(pt));
      let added = [];
      try { added = JSON.parse(localStorage.getItem('mockup-added') || '[]'); } catch (e) {}
      return added.concat(d);
    },
    signOut() { store.clear(); location.href = 'index.html'; },
    bar() {
      const el = document.getElementById('bar');
      const s = Vault.session();
      if (!el || !s) return;
      const here = location.pathname.split('/').pop() || 'home.html';
      const links = [['home.html', 'Home'], ['jobs.html', 'My jobs'], ['products.html', 'Products'], ['doc.html', 'Document'], ['phone.html', 'Phone view'], ['index.html?preview=1', 'Sign-in page'], ['about.html', 'About this concept']];
      if (s.role === 'admin') links.push(['admin.html', 'Admin']);
      el.className = 'cbar';
      el.innerHTML = '<div class="cbar-in"><span class="cbar-tag">Concept preview</span><span class="cbar-note">A proposed redesign of myDIRTT, DIRTT\'s private portal for partners and employees. Not an official DIRTT website.</span><nav class="cbar-nav" aria-label="Preview screens"></nav><span class="cbar-who"></span></div>';
      const nav = el.querySelector('.cbar-nav');
      links.forEach(([h, t]) => { const a = document.createElement('a'); a.href = h; a.textContent = t; if (h.split('?')[0] === here && !h.includes('?')) a.setAttribute('aria-current', 'page'); nav.appendChild(a); });
      const who = el.querySelector('.cbar-who');
      who.textContent = 'Signed in as ' + (s.role === 'admin' ? 'admin' : 'guest') + ' · ';
      const out = document.createElement('button'); out.type = 'button'; out.textContent = 'Sign out'; out.addEventListener('click', Vault.signOut); who.appendChild(out);
    }
  };
  window.Vault = Vault;
})();
