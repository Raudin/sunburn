import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Minus, Plus, X } from 'lucide-react';

const pad = value => String(value).padStart(2, '0');
const dateKey = day => [String(day.getFullYear()).padStart(4, '0'), pad(day.getMonth() + 1), pad(day.getDate())].join('-');
const months = Array.from({ length: 12 }, (_, month) =>
  new Date(2024, month, 1).toLocaleString(undefined, { month: 'long' }));
const weekdays = Array.from({ length: 7 }, (_, i) =>
  new Date(2024, 0, 7 + i).toLocaleString(undefined, { weekday: 'short' }));

function Calendar({ value, choose }) {
  const [cursor, setCursor] = useState(() => value ? new Date(value + 'T12:00') : new Date());
  const grid = useRef(null);
  const moveFocus = useRef(true);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(cursor);
  first.setDate(1);
  const last = new Date(first);
  last.setMonth(month + 1, 0);

  useLayoutEffect(() => {
    if (moveFocus.current) grid.current.querySelector('[tabindex="0"]')?.focus();
    moveFocus.current = false;
  }, [cursor]);

  function navigate(offset, unit) {
    const next = new Date(cursor);
    if (unit === 'month') {
      next.setDate(1);
      next.setMonth(month + offset);
      const end = new Date(next);
      end.setMonth(next.getMonth() + 1, 0);
      next.setDate(Math.min(cursor.getDate(), end.getDate()));
    } else {
      next.setDate(next.getDate() + offset);
    }
    if (next.getFullYear() >= 1 && next.getFullYear() <= 9999) setCursor(next);
  }

  function onKey(event) {
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
      Home: -cursor.getDay(), End: 6 - cursor.getDay(), PageUp: -1, PageDown: 1 };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    moveFocus.current = true;
    navigate(offsets[event.key], event.key.startsWith('Page') ? 'month' : 'day');
  }

  return <>
    <div className="month-nav">
      <button type="button" aria-label="Previous month" onClick={() => navigate(-1, 'month')}><ChevronLeft /></button>
      <strong aria-live="polite">{months[month]} {year}</strong>
      <button type="button" aria-label="Next month" onClick={() => navigate(1, 'month')}><ChevronRight /></button>
    </div>
    <div className="calendar-days" ref={grid} onKeyDown={onKey}>
      {weekdays.map(day => <span key={day} aria-hidden="true">{day}</span>)}
      {Array.from({ length: last.getDate() }, (_, index) => {
        const day = new Date(first);
        day.setDate(index + 1);
        const key = dateKey(day);
        return <button key={key} type="button" tabIndex={index + 1 === cursor.getDate() ? 0 : -1}
          style={index === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
          aria-label={day.toLocaleDateString(undefined, { dateStyle: 'full' })}
          aria-current={key === dateKey(new Date()) ? 'date' : undefined}
          aria-pressed={key === value} onClick={() => choose(key)}>{index + 1}</button>;
      })}
    </div>
  </>;
}

function ClockField({ name, initial, max }) {
  const ref = useRef(null);
  const title = name === 'hour' ? 'Hour' : 'Minute';
  function step(offset) {
    const field = ref.current;
    field.value = pad((Number(field.value || 0) + offset + max + 1) % (max + 1));
  }
  return <div>
    <label>{title} (0–{max})
      <input ref={ref} autoFocus={name === 'hour'} name={name} type="number" min="0" max={max} required defaultValue={initial} />
    </label>
    <div className="clock-stepper">
      <button type="button" aria-label={'Decrease ' + name} onClick={() => step(-1)}><Minus size={16} /></button>
      <button type="button" aria-label={'Increase ' + name} onClick={() => step(1)}><Plus size={16} /></button>
    </div>
  </div>;
}

function Clock({ value, choose }) {
  const [hour, minute] = (value || '12:00').split(':');
  function apply(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    choose(pad(Number(fields.get('hour'))) + ':' + pad(Number(fields.get('minute'))));
  }
  return <form className="clock-form" onSubmit={apply}>
    <div className="clock-fields">
      <ClockField name="hour" initial={hour} max={23} />
      <ClockField name="minute" initial={minute} max={59} />
    </div>
    <button className="ui-button ui-button-primary" type="submit">Set time</button>
  </form>;
}

export function DeparturePickers() {
  const [open, setOpen] = useState(null);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const date = useRef(null);
  const time = useRef(null);
  const isDate = open === 'date';

  useLayoutEffect(() => {
    if (open) {
      dialog.current.showModal();
      dialog.current.querySelector('[tabindex="0"], input')?.focus();
    }
  }, [open]);

  function launch(kind, event) {
    trigger.current = event.currentTarget;
    setOpen(kind);
  }

  function choose(value) {
    const field = isDate ? date.current : time.current;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    dialog.current.close();
  }

  return <div className="time-row">
    <input hidden type="date" ref={date} id="checkDate" aria-label="Departure date" />
    <input hidden type="time" ref={time} id="checkTime" aria-label="Departure time" />
    <button type="button" id="openDate" className="picker-trigger" aria-haspopup="dialog"
      aria-labelledby="dateLabel dateCaption" onClick={e => launch('date', e)}>
      <span id="dateLabel" className="sr-only">Departure date</span><span id="dateCaption">Date</span><CalendarDays size={16} />
    </button>
    <button type="button" id="openTime" className="picker-trigger" aria-haspopup="dialog"
      aria-labelledby="timeLabel timeCaption" onClick={e => launch('time', e)}>
      <span id="timeLabel" className="sr-only">Departure time</span><span id="timeCaption">Time</span><Clock3 size={16} />
    </button>
    {open && createPortal(<dialog ref={dialog} className="picker-dialog" aria-labelledby="pickerTitle"
      onClose={() => { setOpen(null); trigger.current?.focus(); }}
      onClick={e => { if (e.target === dialog.current) {
        const box = dialog.current.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.current.close();
      } }}>
      <div className="picker-header"><h2 id="pickerTitle">{isDate ? 'Departure date' : 'Departure time'}</h2>
        <button type="button" aria-label="Close picker" onClick={() => dialog.current.close()}><X size={20} /></button>
      </div>
      {isDate ? <Calendar value={date.current.value} choose={choose} /> : <Clock value={time.current.value} choose={choose} />}
    </dialog>, document.body)}
  </div>;
}
