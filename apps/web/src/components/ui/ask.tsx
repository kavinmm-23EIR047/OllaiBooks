'use client';

import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import './messages.css';

interface AskOptions {
  /** What happens, in one or two short sentences. */
  text?: string;
  /** The confirm button says what it does: "Delete bill", not "OK". */
  yes?: string;
  no?: string;
  /** Something is lost for good. The box is red and starts on the safe button, so a stray Enter or barcode scan deletes nothing. */
  danger?: boolean;
}

interface AskTextOptions extends AskOptions {
  label: string;
  placeholder?: string;
  /** Common answers, filled in with one tap. */
  choices?: string[];
}

type BoxProps = AskOptions & { title: string; input?: AskTextOptions; onDone: (answer: string | null) => void };

function AskBox({ title, text, yes = 'Yes, continue', no = 'Cancel', danger, input, onDone }: BoxProps) {
  const box = React.useRef<HTMLDialogElement>(null);
  const [value, setValue] = React.useState('');
  const id = React.useId();
  const [theme] = React.useState(themeOf);
  const finish = (answer: string | null) => {
    // Closing first gives the focus back to where it was.
    if (box.current?.open) box.current.close?.();
    onDone(answer);
  };
  React.useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    dialog.querySelector<HTMLElement>('[data-first]')?.focus();
  }, []);
  const Icon = danger ? AlertTriangle : HelpCircle;
  return (
    <dialog
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      aria-describedby={text ? `${id}-text` : undefined}
      className={`ob-ask${danger ? ' danger' : ''}`}
      // Same colours and font as the billing screen.
      style={theme}
      onCancel={event => { event.preventDefault(); finish(null); }}
      onMouseDown={event => {
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) finish(null);
      }}
    >
      <form method="dialog" onSubmit={event => { event.preventDefault(); if (!input || value.trim()) finish(value.trim()); }}>
        <div className="ob-ask-head"><span aria-hidden="true"><Icon size={20} /></span><h2 id={`${id}-title`}>{title}</h2></div>
        {text && <p id={`${id}-text`}>{text}</p>}
        {input && (
          <>
            <label>{input.label}<input data-first maxLength={200} value={value} placeholder={input.placeholder} onChange={event => setValue(event.target.value)} /></label>
            {input.choices && <div className="ob-ask-chips">{input.choices.map(choice => <button key={choice} type="button" onClick={() => setValue(choice)}>{choice}</button>)}</div>}
          </>
        )}
        <div className="ob-ask-foot">
          <button type="button" data-first={!input && danger ? true : undefined} onClick={() => finish(null)}>{no}</button>
          <button type="submit" className="yes" data-first={!input && !danger ? true : undefined} disabled={Boolean(input) && !value.trim()}>{yes}</button>
        </div>
      </form>
    </dialog>
  );
}

function themeOf(): React.CSSProperties {
  const app = document.querySelector<HTMLElement>('.pos-app');
  if (!app) return {};
  const colours = Object.fromEntries(['--brand-blue', '--brand-blue-hover', '--brand-blue-soft', '--brand-blue-border', '--ink']
    .map(name => [name, app.style.getPropertyValue(name)]).filter(([, value]) => value));
  return { ...colours, fontFamily: getComputedStyle(app).fontFamily };
}

let openBox: Promise<string | null> | null = null;

function open(props: Omit<BoxProps, 'onDone'>): Promise<string | null> {
  // One question at a time: a second tap while a box is open answers "no" to the second.
  if (openBox) return Promise.resolve(null);
  const host = document.createElement('div');
  // Keys pressed in the box must not also close the popup behind it.
  host.addEventListener('keydown', event => event.stopPropagation());
  const mount = host.appendChild(document.createElement('div'));
  document.body.appendChild(host);
  const root = createRoot(mount);
  openBox = new Promise<string | null>(resolve => {
    root.render(<AskBox {...props} onDone={answer => {
      openBox = null;
      window.setTimeout(() => { root.unmount(); host.remove(); }, 0);
      resolve(answer);
    }} />);
  });
  return openBox;
}

/** Asks a yes/no question in the app's own box (never the browser's). Resolves to true only for yes. */
export async function ask(title: string, options: AskOptions = {}): Promise<boolean> {
  return (await open({ title, ...options })) !== null;
}

/** Asks for a short text. Resolves to null when the person cancels; never to an empty text. */
export function askText(title: string, options: AskTextOptions): Promise<string | null> {
  return open({ title, ...options, input: options });
}
