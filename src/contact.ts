// URL that accepts the form as a JSON POST. Set VITE_CONTACT_ENDPOINT at build time.
const ENDPOINT: string | undefined = import.meta.env.VITE_CONTACT_ENDPOINT;

export function setUpContactForm(dialog: HTMLDialogElement) {
  const form = dialog.querySelector<HTMLFormElement>('#contact-form')!;
  const status = form.querySelector('output')!;
  const send = form.querySelector('button')!;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!ENDPOINT) {
      status.textContent = 'This form is not connected yet, so nothing was sent.';
      return;
    }
    send.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok) throw new Error(response.statusText);
      form.reset();
      status.textContent = 'Message sent. Thank you.';
    } catch {
      status.textContent = 'The message could not be sent. Please email instead.';
    } finally {
      send.disabled = false;
    }
  });

  return form;
}
