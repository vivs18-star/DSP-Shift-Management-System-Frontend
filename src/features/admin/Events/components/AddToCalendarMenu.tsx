import { useEffect, useRef, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  downloadEventIcs,
  type CalendarExportEvent
} from '../utils/calendarExport';

type Props = {
  event: CalendarExportEvent | null;
};

export default function AddToCalendarMenu({ event }: Props) {
  const { t } = useTranslation('events');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!event?.title || !event.startsAt || !event.endsAt) return null;

  const openExternal = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <Button
        type="button"
        variant="outline"
        title={t('addToCalendar.title')}
        onClick={() => setOpen((v) => !v)}
        icon={<Icon name="calendar" className="icon-wrapper h-4 w-4" />}
        className="w-full sm:w-auto"
      />

      {open ? (
        <div
          className="absolute left-0 right-0 z-20 mt-2 min-w-[220px] rounded-xl border border-border bg-card p-1.5 shadow-lg sm:left-auto sm:right-0"
          role="menu"
        >
          <p className="px-2.5 py-1.5 text-[11px] text-muted-foreground">
            {t('addToCalendar.hint')}
          </p>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-foreground hover:bg-muted/60"
            onClick={() => openExternal(buildGoogleCalendarUrl(event))}
          >
            {t('addToCalendar.google')}
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-foreground hover:bg-muted/60"
            onClick={() => openExternal(buildOutlookCalendarUrl(event))}
          >
            {t('addToCalendar.outlook')}
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-foreground hover:bg-muted/60"
            onClick={() => {
              downloadEventIcs(event);
              setOpen(false);
            }}
          >
            {t('addToCalendar.apple')}
          </button>
          <div className="my-1 border-t border-border" />
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-foreground hover:bg-muted/60"
            onClick={() => {
              downloadEventIcs(event);
              setOpen(false);
            }}
          >
            <Icon name="download" className="icon-wrapper h-3.5 w-3.5" />
            {t('addToCalendar.downloadIcs')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
