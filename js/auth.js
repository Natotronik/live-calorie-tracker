// Inicio de sesión con Google (Google Identity Services).
// Solo identifica al usuario: los datos se guardan por usuario en el dispositivo.

export function decodeJwt(token) {
  const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Renderiza el botón "Iniciar sesión con Google" dentro de `container`.
export function renderGoogleButton(container, clientId, onSignIn) {
  const tryInit = (attempts = 0) => {
    if (!window.google?.accounts?.id) {
      if (attempts < 50) setTimeout(() => tryInit(attempts + 1), 150);
      return;
    }
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (resp) => {
        const p = decodeJwt(resp.credential);
        onSignIn({ id: 'g_' + p.sub, name: p.name || p.email, email: p.email, picture: p.picture || '' });
      },
    });
    window.google.accounts.id.renderButton(container, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      locale: 'es',
      width: 280,
    });
  };
  tryInit();
}
