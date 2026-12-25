export function displayMode(button, status, listen, resize) {
  const root=document.documentElement;
  let pending=false;
  function sync() {
    const native=document.fullscreenElement===root;
    if (native) document.body.classList.remove('expanded');
    const expanded=document.body.classList.contains('expanded');
    const label=native ? 'Exit full screen' : expanded ? 'Restore view' :
      document.fullscreenEnabled && root.requestFullscreen ? 'Full screen' : 'Expand in tab';
    button.dataset.mode=native ? 'fullscreen' : expanded ? 'expanded' : 'window';
    button.setAttribute('aria-pressed',String(native || expanded));
    button.setAttribute('aria-label',label);
    button.title=`${label} (F)`;
    status.textContent=expanded ? 'Expanded in this tab. Browser full screen is unavailable.' : '';
    resize();
  }
  async function toggle() {
    if (pending) return;
    pending=true;
    try {
      if (document.fullscreenElement===root) {
        await document.exitFullscreen();
      } else if (document.body.classList.contains('expanded')) {
        document.body.classList.remove('expanded');
      } else {
        if (document.fullscreenEnabled && root.requestFullscreen) await root.requestFullscreen({navigationUI:'hide'});
        else document.body.classList.add('expanded');
      }
    } catch (error) {
      if (!document.fullscreenElement) document.body.classList.add('expanded');
      console.warn('Full screen request:',error.message);
    } finally {
      pending=false;
      sync();
    }
  }
  listen(document,'fullscreenchange',sync);
  listen(button,'click',toggle);
  sync();
  return toggle;
}
