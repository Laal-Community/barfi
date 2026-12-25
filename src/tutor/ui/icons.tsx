// Small line icons for the tutor's controls (same style as components/ui Icon: 24-unit viewBox, currentColor).
const PATHS = {
  mic: '<path fill="currentColor" d="M12 2a3.5 3.5 0 013.5 3.5v6a3.5 3.5 0 01-7 0v-6A3.5 3.5 0 0112 2zm-7 9.5h2a5 5 0 0010 0h2a7 7 0 01-6 6.93V21h-2v-2.57A7 7 0 015 11.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/>',
  sound: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4zm12.5-1.5a6 6 0 010 9l-1.4-1.4a4 4 0 000-6.2zm2.8-2.8a10 10 0 010 14.6l-1.4-1.4a8 8 0 000-11.8z"/>',
  muted: '<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4zm11.3.7l1.4-1.4 2.3 2.3 2.3-2.3 1.4 1.4-2.3 2.3 2.3 2.3-1.4 1.4-2.3-2.3-2.3 2.3-1.4-1.4 2.3-2.3z"/>',
  replay: '<path fill="currentColor" d="M12 5V2L7 6l5 4V7a5 5 0 11-5 5H5a7 7 0 107-7z"/>',
  keyboard: '<path fill="currentColor" d="M3 6h18a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1V7a1 1 0 011-1zm2 3v2h2V9zm4 0v2h2V9zm4 0v2h2V9zm4 0v2h2V9zM5 13v2h2v-2zm4 0v2h6v-2zm8 0v2h2v-2z"/>',
  text: '<path fill="currentColor" d="M4 5h16v2H4zm0 4h16v2H4zm0 4h10v2H4zm0 4h13v2H4z"/>',
  close: '<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>',
  lock: '<path fill="currentColor" d="M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V8a3 3 0 00-6 0z"/>',
  send: '<path fill="currentColor" d="M3 11.5L21 3l-8.5 18-2.2-7.3z"/>',
  globe: '<path fill="currentColor" d="M12 2a10 10 0 110 20 10 10 0 010-20zm-1.6 2.2A8 8 0 004.1 11H8a15 15 0 012.4-6.8zm3.2 0A15 15 0 0116 11h3.9a8 8 0 00-6.3-6.8zM10 11h4a13 13 0 00-2-5.9A13 13 0 0010 11zm-5.9 2a8 8 0 006.3 6.8A15 15 0 018 13zm5.9 0a13 13 0 002 5.9 13 13 0 002-5.9zm6 0a15 15 0 01-2.4 6.8 8 8 0 006.3-6.8z"/>',
  speed: '<path fill="currentColor" d="M12 4a10 10 0 019.2 13.9l-1.8-.8A8 8 0 104.6 17l-1.8.9A10 10 0 0112 4zm4.2 3.4l1.4 1.4-4.2 5.1a2 2 0 11-1.5-1.3z"/>',
  trash: '<path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7zm4 2v8h1.5v-8zm2.5 0v8H14v-8z"/>',
};
export type TIconName = keyof typeof PATHS;
export const TIcon = ({ name }: { name: TIconName }) => (
  <span className="icon t-icon" aria-hidden="true"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: PATHS[name] }} /></span>
);
